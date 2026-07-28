// ERP personas and role-group helpers used by RBAC middleware and seeding.
const ROLES = {
  ADMIN: 'Super Admin',
  MANAGER: 'Transport Manager',
  FACULTY: 'Faculty',
  DRIVER: 'Driver',
  STUDENT: 'Student',
};

const ALL_ROLES = Object.values(ROLES);

// Roles allowed to create/update/delete transport records.
const WRITE_ROLES = [ROLES.ADMIN, ROLES.MANAGER];

// Roles allowed to manage users / settings / audit.
const ADMIN_ROLES = [ROLES.ADMIN];

module.exports = { ROLES, ALL_ROLES, WRITE_ROLES, ADMIN_ROLES };
