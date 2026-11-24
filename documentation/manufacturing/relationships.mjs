export default {
  concepts: [
    ["bom", "Bill of materials", "A recipe specifying the product to make and the components needed for a batch.", "/manufacturing/boms/"],
    ["component", "Recipe component", "One ingredient or part and the quantity a recipe calls for.", "/manufacturing/boms/"],
    ["production", "Production order", "The plan and execution record for making a batch of finished goods.", "/manufacturing/orders/"],
    ["work-step", "Production work step", "An operation on a production order with progress and recorded work.", "/manufacturing/orders/"],
  ],
  relationships: [
    ["bom", "specifies how to make a", "product", "can be made using a"],
    ["component", "belongs to a", "bom", "lists a"],
    ["component", "calls for a", "product", "can be used as a"],
    ["production", "uses a", "bom", "can be used for a"],
    ["production", "is run for an", "operating-company", "can run a"],
    ["production", "uses components from a", "location", "can supply components for a"],
    ["production", "delivers finished goods to a", "location", "can receive finished goods from a"],
    ["production", "carries out production at a", "location", "can be the production location for a"],
    ["work-step", "belongs to a", "production", "can include a"],
    ["production", "consumes components or receives output through a", "movement", "can record stock changes for a"],
    ["production", "can record standard-cost valuation in a", "posting", "can record the value of a"],
  ],
};
