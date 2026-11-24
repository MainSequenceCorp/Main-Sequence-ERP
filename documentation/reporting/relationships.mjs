export default {
  concepts: [
    ["report", "Saved report", "A saved choice of what to report on and which source records to include.", "/reporting/definitions/"],
    ["commercial-report", "Commercial reconciliation report", "A report comparing confirmed sales orders with posted customer invoices and their outstanding amounts.", "/reporting/definitions/"],
    ["operations-report", "Operations status report", "A report counting the states of work across delivery, stock, purchasing and production.", "/reporting/definitions/"],
    ["schedule", "Report schedule", "A timetable for queuing runs of a saved report.", "/reporting/schedules/"],
    ["run", "Report run", "One execution of a report, retaining the source information it captured.", "/reporting/runs/"],
    ["report-step", "Report source step", "The part of a report run that collects results from one module.", "/reporting/runs/"],
  ],
  relationships: [
    ["commercial-report", "is a kind of", "report", "can be a"],
    ["operations-report", "is a kind of", "report", "can be an"],
    ["commercial-report", "reads the confirmed value of a", "sales-order", "can be included when confirmed in a"],
    ["commercial-report", "reads billed amounts from a posted", "invoice", "can be included when posted in a"],
    ["operations-report", "counts the status of a", "project", "can be counted in an"],
    ["operations-report", "counts the status of a", "movement", "can be counted in an"],
    ["operations-report", "counts the status of a", "purchase-order", "can be counted in an"],
    ["operations-report", "counts the status of a", "production", "can be counted in an"],
    ["schedule", "queues runs of a", "report", "can run on a"],
    ["run", "captures results for a", "report", "can be executed as a"],
    ["run", "can be triggered by a", "schedule", "can trigger a"],
    ["report-step", "captures one source for a", "run", "contains a"],
  ],
};
