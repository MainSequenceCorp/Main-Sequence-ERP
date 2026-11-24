export default {
  concepts: [
    ["website", "Website", "A storefront where an operating company publishes service offers.", "/commerce/sites/"],
    ["offer", "Service offer", "A service published on a particular website at a set unit price.", "/commerce/offers/"],
    ["portal-access", "Portal access", "An expiring access code issued for one customer on one website.", "/commerce/grants/"],
    ["checkout", "Checkout", "A customer's placed order for service offers, preserving the selected quantities and prices.", "/commerce/checkouts/"],
  ],
  relationships: [
    ["website", "belongs to an", "operating-company", "can publish a"],
    ["website", "prices its offers in a", "currency", "can be used for pricing on a"],
    ["offer", "is listed on a", "website", "can publish a"],
    ["offer", "sets a selling price for a", "service", "can be sold through a"],
    ["portal-access", "admits a", "customer", "can receive"],
    ["portal-access", "grants entry to a", "website", "can be accessed through"],
    ["checkout", "uses a customer's", "portal-access", "allows a"],
    ["checkout", "is placed on a", "website", "can receive a"],
    ["checkout", "records the agreed price of a selected", "offer", "can be purchased in a"],
    ["checkout", "creates a confirmed", "sales-order", "can originate from a"],
    ["checkout", "can be billed through a", "invoice", "can bill a"],
  ],
};
