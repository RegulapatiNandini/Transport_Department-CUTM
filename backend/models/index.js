// Central model registry. Maps each REST resource path to its Mongoose model
// plus list-search/filter config and write permissions. The generic CRUD
// controller and the router builder consume this so every module gets a
// consistent GET/POST/PUT/PATCH/DELETE API with zero boilerplate.
const { WRITE_ROLES, ADMIN_ROLES } = require('../utils/roles');

const models = {
  User: require('./User'),
  Role: require('./Role'),
  Vehicle: require('./Vehicle'),
  Driver: require('./Driver'),
  Route: require('./Route'),
  Stoppage: require('./Stoppage'),
  Insurance: require('./Insurance'),
  Pollution: require('./Pollution'),
  RcBook: require('./RcBook'),
  Fitness: require('./Fitness'),
  Permit: require('./Permit'),
  Maintenance: require('./Maintenance'),
  Fuel: require('./Fuel'),
  Document: require('./Document'),
  Notification: require('./Notification'),
  Student: require('./Student'),
  Faculty: require('./Faculty'),
  Trip: require('./Trip'),
  VehicleAssignment: require('./VehicleAssignment'),
  Expense: require('./Expense'),
  TransportFee: require('./TransportFee'),
  Attendance: require('./Attendance'),
  GpsLog: require('./GpsLog'),
  AuditLog: require('./AuditLog'),
  Setting: require('./Setting'),
  // QR attendance & fleet module
  Employee: require('./Employee'),
  RouteStop: require('./RouteStop'),
  RouteAssignment: require('./RouteAssignment'),
  QrCode: require('./QrCode'),
  ScanEvent: require('./ScanEvent'),
  Device: require('./Device'),
  VehiclePosition: require('./VehiclePosition'),
};

// Order roughly matches the sidebar / dashboard modules.
const registry = [
  { path: 'vehicles', model: models.Vehicle, label: 'Vehicles',
    searchFields: ['vehicleNumber', 'registrationNumber', 'brand', 'model', 'assignedDriver', 'assignedRoute'],
    filterFields: ['vehicleType', 'status', 'fuelType', 'category'] },

  { path: 'drivers', model: models.Driver, label: 'Drivers',
    searchFields: ['name', 'employeeId', 'mobile', 'email', 'licenseNumber', 'assignedRoute'],
    filterFields: ['status', 'designation', 'assignedRouteCode'] },

  { path: 'routes', model: models.Route, label: 'Routes',
    searchFields: ['routeNumber', 'routeName', 'source', 'destination', 'assignedVehicle', 'assignedDriver'],
    filterFields: ['status'] },

  { path: 'stoppages', model: models.Stoppage, label: 'Stoppages',
    searchFields: ['stopName', 'routeNumber'],
    filterFields: ['routeCode', 'routeNumber'] },

  { path: 'insurance', model: models.Insurance, label: 'Insurance',
    searchFields: ['vehicleNumber', 'company', 'policyNumber'],
    filterFields: ['renewalStatus', 'vehicleCode'] },

  { path: 'pollution', model: models.Pollution, label: 'Pollution',
    searchFields: ['vehicleNumber', 'certificateNumber'],
    filterFields: ['vehicleCode'] },

  { path: 'rc-book', model: models.RcBook, label: 'RC Book',
    searchFields: ['vehicleNumber', 'registrationNumber'],
    filterFields: ['vehicleCode'] },

  { path: 'fitness', model: models.Fitness, label: 'Fitness',
    searchFields: ['vehicleNumber', 'certificateNumber'],
    filterFields: ['status', 'vehicleCode'] },

  { path: 'permits', model: models.Permit, label: 'Permits',
    searchFields: ['vehicleNumber', 'permitNumber'],
    filterFields: ['permitType', 'vehicleCode'] },

  { path: 'maintenance', model: models.Maintenance, label: 'Maintenance',
    searchFields: ['vehicleNumber', 'description', 'workshop', 'technician'],
    filterFields: ['status', 'category', 'vehicleCode'] },

  { path: 'fuel', model: models.Fuel, label: 'Fuel',
    searchFields: ['vehicleNumber', 'fuelStation'],
    filterFields: ['vehicleCode'] },

  { path: 'documents', model: models.Document, label: 'Documents',
    searchFields: ['title', 'vehicleNumber', 'category', 'fileName'],
    filterFields: ['category', 'vehicleCode', 'entityType'] },

  { path: 'notifications', model: models.Notification, label: 'Notifications',
    searchFields: ['title', 'message'],
    filterFields: ['type', 'severity', 'read'] },

  { path: 'students', model: models.Student, label: 'Students',
    searchFields: ['name', 'rollNumber', 'route', 'department', 'stopName'],
    filterFields: ['status', 'feeStatus', 'routeCode'] },

  { path: 'faculty', model: models.Faculty, label: 'Faculty',
    searchFields: ['name', 'employeeId', 'department', 'route'],
    filterFields: ['status', 'routeCode'] },

  { path: 'trips', model: models.Trip, label: 'Trips',
    searchFields: ['routeNumber', 'vehicleNumber', 'driver'],
    filterFields: ['status', 'shift', 'tripDate', 'routeCode'] },

  { path: 'vehicle-assignments', model: models.VehicleAssignment, label: 'Vehicle Assignments',
    searchFields: ['vehicleNumber', 'driver', 'routeNumber'],
    filterFields: ['status', 'vehicleCode'] },

  { path: 'expenses', model: models.Expense, label: 'Expenses',
    searchFields: ['description', 'vehicleNumber', 'paidTo'],
    filterFields: ['category', 'vehicleCode'] },

  { path: 'transport-fees', model: models.TransportFee, label: 'Transport Fees',
    searchFields: ['studentName', 'route', 'receiptNumber'],
    filterFields: ['status', 'routeCode', 'academicYear'] },

  { path: 'attendance', model: models.Attendance, label: 'Attendance',
    searchFields: ['studentName', 'routeNumber'],
    filterFields: ['status', 'date', 'routeCode'] },

  { path: 'gps-logs', model: models.GpsLog, label: 'GPS Logs',
    searchFields: ['vehicleNumber'],
    filterFields: ['vehicleCode'] },

  // ---- QR attendance & fleet module ----
  { path: 'employees', model: models.Employee, label: 'Employees',
    searchFields: ['employeeId', 'name', 'department', 'designation', 'email', 'mobile'],
    filterFields: ['status', 'department', 'shift'] },

  { path: 'route-stops', model: models.RouteStop, label: 'Route Stops',
    searchFields: ['stopName', 'routeCode', 'routeNumber'],
    filterFields: ['routeCode', 'isActive'] },

  { path: 'route-assignments', model: models.RouteAssignment, label: 'Rider Assignments',
    searchFields: ['employeeId', 'employeeName', 'routeCode', 'routeNumber'],
    filterFields: ['routeCode', 'direction', 'isActive'] },

  { path: 'scan-events', model: models.ScanEvent, label: 'Scan Events',
    searchFields: ['employeeId', 'employeeName', 'routeCode', 'routeNumber', 'stopName'],
    filterFields: ['routeCode', 'eventType', 'isValid', 'offlineBatch'], readOnly: true },

  { path: 'audit-logs', model: models.AuditLog, label: 'Audit Logs',
    searchFields: ['actorEmail', 'action', 'entity'],
    filterFields: ['action', 'entity'], writeRoles: ADMIN_ROLES, readRoles: ADMIN_ROLES, readOnly: true },

  { path: 'roles', model: models.Role, label: 'Roles',
    searchFields: ['name', 'description'],
    filterFields: [], writeRoles: ADMIN_ROLES },

  { path: 'settings', model: models.Setting, label: 'Settings',
    searchFields: ['key', 'label', 'group'],
    filterFields: ['group'], writeRoles: ADMIN_ROLES },

  { path: 'users', model: models.User, label: 'Users',
    searchFields: ['name', 'username', 'email', 'role'],
    filterFields: ['role', 'active'], writeRoles: ADMIN_ROLES, readRoles: ADMIN_ROLES },
];

// Apply default write roles where not explicitly set.
for (const r of registry) {
  if (!r.writeRoles) r.writeRoles = WRITE_ROLES;
}

module.exports = { models, registry };
