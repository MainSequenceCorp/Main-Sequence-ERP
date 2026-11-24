export default {
  concepts: [
    ["module", "ERP module", "An area of the ERP, such as Sales or Inventory, that supports a particular kind of work.", "/settings/modules/"],
    ["module-activation", "Module activation", "The choice of which provisioned modules are active for an environment.", "/settings/modules/"],
    ["menu-preferences", "Menu preferences", "Your choices about which available modules appear in your navigation.", "/settings/user-preferences/"],
    ["connector", "Connector installation", "A configured connection that brings work from another service into the ERP.", "/settings/connectors/"],
  ],
  relationships: [
    ["module", "can require another", "module", "can be required by another"],
    ["module-activation", "determines availability of an", "module", "can be made available through"],
    ["connector", "can bring outside records into an", "module", "can accept outside records through a"],
    ["menu-preferences", "can hide an", "module", "can be hidden through"],
  ],
};
