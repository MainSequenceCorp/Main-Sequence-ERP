export default {
  concepts: [
    ["project", "Project", "A body of delivery work for a customer, managed from planning through completion.", "/projects/projects/"],
    ["delivery-task", "Delivery task", "A piece of project work with an assignee, estimate or deadline.", "/projects/tasks/"],
    ["time-entry", "Time entry", "Minutes of effort recorded against one delivery task.", "/projects/tasks/"],
  ],
  relationships: [
    ["project", "delivers work for a", "customer", "can commission a"],
    ["project", "is run by an", "operating-company", "can run a"],
    ["project", "can deliver services from a confirmed", "sales-order", "can create a delivery"],
    ["project", "can be billed through a", "invoice", "can bill a delivered"],
    ["delivery-task", "belongs to a", "project", "can contain a"],
    ["delivery-task", "can be assigned to a", "person", "can be assigned a"],
    ["delivery-task", "can fulfill a", "sales-line", "can generate a"],
    ["time-entry", "records effort on a", "delivery-task", "can have effort recorded in a"],
  ],
};
