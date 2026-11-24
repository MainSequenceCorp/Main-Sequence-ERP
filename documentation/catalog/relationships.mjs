export default {
  concepts: [
    ["item", "Catalog item", "A product or service the business can offer for sale or buy.", "/catalog/items/"],
    ["product", "Physical product", "A tangible catalog item that can be held in stock.", "/catalog/items/"],
    ["service", "Service", "A catalog item representing work, such as an hour of consulting.", "/catalog/items/"],
    ["category", "Product category", "A group used to organize catalog items. Categories can be nested.", "/catalog/categories/"],
    ["unit", "Unit of measure", "How a quantity is counted or measured, such as pieces or hours.", "/catalog/units/"],
    ["unit-group", "Unit group", "A family of units that measure the same thing and can be converted into one another.", "/catalog/unit-groups/"],
  ],
  relationships: [
    ["product", "is a kind of", "item", "can be a"],
    ["service", "is a kind of", "item", "can be a"],
    ["item", "is classified under a", "category", "groups a"],
    ["category", "can sit inside another", "category", "can contain a narrower"],
    ["item", "is measured in a", "unit", "can measure a"],
    ["item", "can be purchased in a different", "unit", "can be the purchasing unit for a"],
    ["unit", "can be the reference unit for a", "unit-group", "can establish its scale with a reference"],
    ["unit", "belongs to a", "unit-group", "groups a"],
  ],
};
