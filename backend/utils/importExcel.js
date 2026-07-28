// Reads the three Centurion University transport workbooks from the Downloads
// folder and normalises them into clean, cross-linked record arrays. Handles
// the messy real-world headers (trailing spaces, typos, merged cells, mixed
// date formats, route-number variants) discovered in the source files.
const path = require('path');
const XLSX = require('xlsx');
const { parseDate } = require('./dates');
const { format } = require('./codes');

const FILES = {
  drivers: 'All Drivers Data.xlsx',
  transport: 'Tranport - 02-07-2026.xlsx',
  module: 'Transportation Module-CU.xlsx',
};

// ---- small helpers -------------------------------------------------------
const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const rowsOf = (ws) => XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });

function getSheet(wb, needle) {
  const key = wb.SheetNames.find((n) => n.trim().toLowerCase().includes(needle.toLowerCase()));
  return key ? wb.Sheets[key] : null;
}

function routeNum(s) {
  const m = String(s).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

function splitStops(s) {
  return String(s)
    .split(/[,\n]/)
    .map((x) => clean(x))
    .filter((x) => x && x.length > 1);
}

function maxFee(text) {
  const nums = String(text).match(/\d{4,6}/g);
  if (!nums) return 0;
  return Math.max(...nums.map(Number));
}

function classifyType(category, capacity) {
  const c = category.toLowerCase();
  if (capacity >= 26) return 'HMV';
  if (/\b(bus|truck|health|knowledge)\b/.test(c) && !/mini/.test(c)) return 'HMV';
  return 'LMV';
}

// deterministic coordinates spread around Visakhapatnam for map/GPS usefulness
const VZG = { lat: 17.6868, lng: 83.2185 };
function coord(routeIdx, stopIdx) {
  return {
    latitude: +(VZG.lat + routeIdx * 0.012 - stopIdx * 0.004).toFixed(6),
    longitude: +(VZG.lng + routeIdx * 0.01 + stopIdx * 0.006).toFixed(6),
  };
}

function parseWorkbooks(downloadsDir) {
  const read = (f) => XLSX.readFile(path.join(downloadsDir, f), { cellDates: true });
  const wbDrivers = read(FILES.drivers);
  const wbTransport = read(FILES.transport);
  const wbModule = read(FILES.module);

  // ===================== VEHICLES =====================
  const vehRows = rowsOf(getSheet(wbTransport, 'vehicle')).slice(2); // skip super-header + header
  // Route/capacity maps keyed by route number (from Bus Details + In charge).
  const busRows = rowsOf(getSheet(wbModule, 'bus details')).slice(1);
  const inchargeRows = rowsOf(getSheet(wbTransport, 'in charge')).slice(1);

  const capByRoute = {};
  const busByRoute = {};
  const routeByReg = {};
  for (const r of busRows) {
    const rn = routeNum(r[2]);
    if (!rn) continue;
    busByRoute[rn] = clean(r[1]);
    capByRoute[rn] = parseInt(r[3], 10) || 0;
    routeByReg[clean(r[1]).toUpperCase()] = rn;
  }
  const stopsByRoute = {};
  const driverNameByRoute = {};
  for (const r of inchargeRows) {
    const rn = routeNum(r[2]);
    if (!rn) continue;
    driverNameByRoute[rn] = clean(r[0]);
    if (!capByRoute[rn]) capByRoute[rn] = parseInt(r[3], 10) || 0;
    if (!busByRoute[rn]) busByRoute[rn] = clean(r[1]);
    stopsByRoute[rn] = splitStops(r[4]);
    routeByReg[clean(r[1]).toUpperCase()] = rn;
  }

  const vehicles = [];
  const insurance = [];
  const pollution = [];
  const rcBook = [];
  let vi = 0;
  for (const r of vehRows) {
    const sno = clean(r[0]);
    const reg = clean(r[7]);
    if (!sno || !reg) continue;
    vi += 1;
    const code = format('VEH', vi);
    const desc = clean(r[1]); // "Bus / Tata Marcpolo"
    const [catRaw, ...brandParts] = desc.split('/');
    const category = clean(catRaw) || 'Vehicle';
    const brandModel = clean(brandParts.join('/'));
    const brand = brandModel.split(' ')[0] || '';
    const model = brandModel.split(' ').slice(1).join(' ') || brandModel;
    const rn = routeByReg[reg.toUpperCase()] || null;
    const capacity = rn ? capByRoute[rn] || 0 : 0;

    vehicles.push({
      code,
      vehicleNumber: reg,
      registrationNumber: reg,
      vehicleType: classifyType(category, capacity),
      category,
      brand,
      model,
      description: desc,
      fuelType: /cng/i.test(desc) ? 'CNG' : 'Diesel',
      seatingCapacity: capacity,
      status: 'Active',
      assignedRoute: rn ? `Route ${rn}` : '',
      assignedRouteCode: rn ? format('RTE', rn) : '',
      remarks: rn ? '' : 'Support/utility vehicle (not on a fixed student route).',
    });

    // Insurance (from Insurance No + expiry)
    insurance.push({
      code: format('INS', vi),
      vehicleCode: code,
      vehicleNumber: reg,
      company: 'CUTM Fleet Policy',
      policyNumber: clean(r[5]),
      coverage: 'Comprehensive',
      expiryDate: parseDate(r[6]),
      premium: 0,
      renewalStatus: 'Active',
    });

    // Pollution (PUC number + expiry)
    pollution.push({
      code: format('PUC', vi),
      vehicleCode: code,
      vehicleNumber: reg,
      certificateNumber: clean(r[2]),
      expiryDate: parseDate(r[3]),
    });

    // RC Book (registration)
    rcBook.push({
      code: format('RCB', vi),
      vehicleCode: code,
      vehicleNumber: reg,
      registrationNumber: reg,
      expiryDate: '',
    });
  }
  const vehByReg = Object.fromEntries(vehicles.map((v) => [v.vehicleNumber.toUpperCase(), v]));

  // ===================== DRIVERS (merge two sheets) =====================
  const normName = (s) => clean(s).toLowerCase().replace(/[^a-z]/g, '');
  const empRows = rowsOf(getSheet(wbDrivers, 'sheet1')).slice(1);
  const licRows = rowsOf(getSheet(wbModule, 'driver details')).slice(1);

  const licByName = {};
  for (const r of licRows) {
    const name = clean(r[1]);
    if (!name) continue;
    licByName[normName(name)] = {
      aadhar: clean(r[2]),
      licenseNumber: clean(r[3]),
      dateOfJoining: parseDate(r[4]),
      dob: parseDate(r[5]),
    };
  }

  const drivers = [];
  let di = 0;
  for (const r of empRows) {
    const name = clean(r[1]);
    if (!name || /^name/i.test(name)) continue;
    di += 1;
    const code = format('DRV', di);
    const designation = clean(r[3]) || 'Driver';
    const area = clean(r[8]);
    const routeOrVeh = clean(r[9]);
    const doj = parseDate(r[7]);

    let assignedRoute = '';
    let assignedRouteCode = '';
    let assignedVehicle = '';
    let assignedVehicleCode = '';
    if (/^AP/i.test(routeOrVeh)) {
      assignedVehicle = routeOrVeh.toUpperCase();
      const v = vehByReg[assignedVehicle];
      if (v) assignedVehicleCode = v.code;
    } else if (/^\d+$/.test(routeOrVeh)) {
      const rn = parseInt(routeOrVeh, 10);
      assignedRoute = `Route ${rn}`;
      assignedRouteCode = format('RTE', rn);
      const busReg = busByRoute[rn];
      if (busReg) {
        assignedVehicle = busReg.toUpperCase();
        const v = vehByReg[assignedVehicle];
        if (v) assignedVehicleCode = v.code;
      }
    }

    const lic = licByName[normName(name)] || {};
    const experience = lic.dateOfJoining || doj
      ? Math.max(0, new Date().getFullYear() - new Date(lic.dateOfJoining || doj).getFullYear())
      : 0;

    drivers.push({
      code,
      employeeId: clean(r[2]),
      name,
      designation,
      department: clean(r[4]) || 'Transport',
      mobile: clean(r[5]),
      email: clean(r[6]),
      address: area && !/driver|spare|helper|night|car|v\.c|registrar/i.test(area) ? `${area}, Visakhapatnam, AP` : '',
      aadhar: lic.aadhar || '',
      licenseNumber: lic.licenseNumber || '',
      licenseExpiry: '', // not in source data; a realistic value is generated during seeding
      dob: lic.dob || '',
      dateOfJoining: doj || lic.dateOfJoining || '',
      experience,
      emergencyContact: '',
      assignedRoute,
      assignedRouteCode,
      assignedVehicle,
      assignedVehicleCode,
      status: assignedRoute || assignedVehicle ? 'On Duty' : 'Available',
    });
  }
  const driverByRoute = {};
  const driverByName = {};
  for (const d of drivers) {
    driverByName[normName(d.name)] = d;
    if (d.assignedRoute && /driver/i.test(d.designation)) {
      const rn = routeNum(d.assignedRoute);
      if (rn && !driverByRoute[rn]) driverByRoute[rn] = d;
    }
  }

  // ===================== ROUTES + STOPPAGES =====================
  const haltRows = rowsOf(getSheet(wbModule, 'route')).slice(1);
  const haltByRoute = {};
  for (const r of haltRows) {
    const rn = routeNum(r[2]);
    if (!rn) continue;
    haltByRoute[rn] = { stops: splitStops(r[3]), feeText: clean(r[4]) };
  }

  const routes = [];
  const stoppages = [];
  const allRouteNums = Array.from(
    new Set([...Object.keys(busByRoute), ...Object.keys(stopsByRoute), ...Object.keys(haltByRoute)].map(Number))
  ).sort((a, b) => a - b);

  let si = 0;
  for (const rn of allRouteNums) {
    const code = format('RTE', rn);
    const halt = haltByRoute[rn] || {};
    const stops = (halt.stops && halt.stops.length ? halt.stops : stopsByRoute[rn]) || [];
    const busReg = (busByRoute[rn] || '').toUpperCase();
    const veh = vehByReg[busReg];
    const drv = driverByRoute[rn] || driverByName[normName(driverNameByRoute[rn] || '')];
    const source = stops[0] || '';
    const feeText = halt.feeText || '';

    routes.push({
      code,
      routeNumber: `Route ${rn}`,
      routeName: source ? `${source} – Campus` : `Route ${rn}`,
      source,
      destination: 'Campus',
      distance: 0,
      estimatedTime: '',
      assignedVehicle: busReg,
      assignedVehicleCode: veh ? veh.code : '',
      assignedDriver: drv ? drv.name : clean(driverNameByRoute[rn] || ''),
      assignedDriverCode: drv ? drv.code : '',
      seatingCapacity: capByRoute[rn] || (veh ? veh.seatingCapacity : 0),
      fee: maxFee(feeText),
      feeText,
      stopsCount: stops.length,
      status: 'Active',
    });

    stops.forEach((stopName, idx) => {
      si += 1;
      const { latitude, longitude } = coord(rn, idx);
      const hour = 6 + Math.floor(idx / 3);
      const minute = (idx * 6) % 60;
      const arr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      stoppages.push({
        code: format('STP', si),
        routeCode: code,
        routeNumber: `Route ${rn}`,
        stopNumber: idx + 1,
        stopName,
        latitude,
        longitude,
        arrivalTime: arr,
        departureTime: `${String(hour).padStart(2, '0')}:${String((minute + 2) % 60).padStart(2, '0')}`,
        studentsBoarding: /campus/i.test(stopName) ? 0 : 6 + ((rn + idx) % 5) * 4,
        studentsDropping: 0,
        remarks: idx === 0 ? 'Route start' : /campus/i.test(stopName) ? 'Destination' : 'Boarding point',
      });
    });
  }

  // Back-link vehicles -> assigned driver/route names.
  for (const v of vehicles) {
    const rn = routeNum(v.assignedRoute);
    if (rn && driverByRoute[rn]) {
      v.assignedDriver = driverByRoute[rn].name;
      v.assignedDriverCode = driverByRoute[rn].code;
    }
  }

  return { vehicles, drivers, routes, stoppages, insurance, pollution, rcBook, meta: { routeNums: allRouteNums } };
}

module.exports = { parseWorkbooks, FILES };
