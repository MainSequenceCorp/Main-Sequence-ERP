export default {
  concepts: [
    ["purchase-order", "Purchase order", "Agreed items, quantities and prices for a purchase from a supplier.", "/purchasing/orders/"],
    ["purchase-quote", "Request for quotation", "A proposed purchase prepared before supplier terms are confirmed.", "/purchasing/orders/"],
    ["purchase-line", "Purchase order line", "One product or service and its agreed purchase terms.", "/purchasing/orders/"],
    ["purchase-receipt", "Purchase receipt", "Evidence that an ordered product was received or that a service was accepted.", "/purchasing/orders/"],
  ],
  relationships: [
    ["purchase-quote", "can be confirmed as a", "purchase-order", "can start as a"],
    ["purchase-order", "places an order with a", "supplier", "can supply a"],
    ["purchase-order", "is placed by an", "operating-company", "can place a"],
    ["purchase-order", "is priced in a", "currency", "can be used to price a"],
    ["purchase-order", "can be billed in full on a", "bill", "can bill a received"],
    ["purchase-line", "belongs to a", "purchase-order", "contains a"],
    ["purchase-line", "specifies a", "item", "can be purchased on a"],
    ["purchase-line", "states quantity in a", "unit", "can measure the quantity on a"],
    ["purchase-receipt", "records fulfillment of a", "purchase-line", "can have its fulfillment recorded by a"],
    ["purchase-receipt", "can record physical receipt through a", "movement", "can provide stock evidence for a"],
  ],
};
