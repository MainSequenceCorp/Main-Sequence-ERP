export default {
  concepts: [
    ["quotation", "Sales quotation", "Proposed prices and quantities for a customer. Acceptance allows the same document to become a confirmed order.", "/sales/orders/"],
    ["sales-order", "Sales order", "The agreed items, quantities and prices for a customer.", "/sales/orders/"],
    ["sales-line", "Sales order line", "One item and its commercial terms on a quotation or order.", "/sales/orders/"],
  ],
  relationships: [
    ["quotation", "can be confirmed as a", "sales-order", "can originate as a"],
    ["quotation", "is prepared for a", "customer", "can receive a"],
    ["quotation", "is issued by an", "operating-company", "can issue a"],
    ["quotation", "is priced in a", "currency", "can be used to price a"],
    ["sales-order", "is placed by a", "customer", "can place a"],
    ["sales-order", "is issued by an", "operating-company", "can issue a"],
    ["sales-order", "is priced in a", "currency", "can be used to price a"],
    ["sales-order", "can trace back to a CRM", "deal", "can lead to a"],
    ["sales-line", "belongs to a", "sales-order", "includes a"],
    ["sales-line", "can appear on a", "quotation", "can include a"],
    ["sales-line", "specifies a", "item", "can be ordered on a"],
    ["sales-line", "expresses quantity in a", "unit", "can measure the quantity on a"],
  ],
};
