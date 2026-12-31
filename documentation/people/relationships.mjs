export default {
  concepts: [
    ["employment-agreement", "Employment agreement", "A working schedule for one employment with dated terms and a history of corrections.", "/people/employees/"],
    ["compensation-component", "Pay component", "One separately authorized recurring or single amount under an employment agreement.", "/people/employees/"],
    ["payroll-grant", "Payroll grant", "Permission for a requester and processor to read one employee’s terms for a specified period.", "/people/employees/"],
    ["employee", "Employee", "A directory person's employment with an operating company. An imported employee can have an unknown start date until someone verifies it.", "/people/employees/"],
    ["department", "Department", "A team or business unit within an operating company.", "/people/departments/"],
    ["absence", "Absence request", "An employee's request for time away on specified whole days.", "/people/absences/"],
  ],
  relationships: [
    ["employment-agreement", "records the terms for an", "employee", "can have a separate"],
    ["compensation-component", "belongs to an", "employment-agreement", "can specify a"],
    ["payroll-grant", "is restricted to one", "employee", "can be covered by a"],
    ["payroll-grant", "can permit a limited read of a", "compensation-component", "can be read under a"],
    ["employee", "is the employment record for a", "person", "can have an employment record as an"],
    ["employee", "works for an", "operating-company", "can employ an"],
    ["workspace-roster-enrollment", "can authorize registration of an", "employee", "can be registered through a"],
    ["employee", "can be part of a", "department", "can include an"],
    ["department", "belongs to an", "operating-company", "can have a"],
    ["absence", "is requested for an", "employee", "can have an"],
    ["employee", "can be assigned a", "delivery-task", "can be assigned to an"],
  ],
};
