export default {
  concepts: [
    ["employee", "Employee", "A directory person employed by an operating company.", "/people/employees/"],
    ["department", "Department", "A team or business unit within an operating company.", "/people/departments/"],
    ["absence", "Absence request", "An employee's request for time away on specified whole days.", "/people/absences/"],
  ],
  relationships: [
    ["employee", "is the employment record for a", "person", "can have an employment record as an"],
    ["employee", "works for an", "operating-company", "can employ an"],
    ["employee", "can be part of a", "department", "can include an"],
    ["department", "belongs to an", "operating-company", "can have a"],
    ["absence", "is requested for an", "employee", "can have an"],
    ["employee", "can be assigned a", "delivery-task", "can be assigned to an"],
  ],
};
