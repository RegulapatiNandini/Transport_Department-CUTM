const http = require('http');
const fs = require('fs');w

function login() {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ username: 'admin', password: 'Admin@123' });
    const req = http.request({ hostname: '127.0.0.1', port: 4000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(JSON.parse(d).data.token));
    });
    req.on('error', reject);
    req.write(body); req.end();
  });
}

function importExcel(token, filePath) {
  return new Promise((resolve, reject) => {
    const boundary = '----TestBoundary' + Date.now();
    const fileContent = fs.readFileSync(filePath);
    const header = Buffer.from('--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + require('path').basename(filePath) + '"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n');
    const footer = Buffer.from('\r\n--' + boundary + '--\r\n');
    const body = Buffer.concat([header, fileContent, footer]);

    const req = http.request({ hostname: '127.0.0.1', port: 4000, path: '/api/import/vehicles', method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length } }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => { console.log('Status:', res.statusCode); console.log('Body:', d); resolve(); });
    });
    req.on('error', reject);
    req.write(body); req.end();
  });
}

login().then(token => importExcel(token, 'uploads/test_import.xlsx')).catch(e => console.error(e));
