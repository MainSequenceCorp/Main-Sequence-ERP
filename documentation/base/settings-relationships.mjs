export default {
  concepts: [
    ["module", "ERP module", "An area of the ERP, such as Sales or Inventory, that supports a particular kind of work.", "/settings/modules/"],
    ["module-activation", "Module activation", "The choice of which provisioned modules are active for an environment.", "/settings/modules/"],
    ["menu-preferences", "Menu preferences", "Your choices about which available modules appear in your navigation.", "/settings/user-preferences/"],
    ["connector", "Connector installation", "A connector registers its configuration site and can register its API for ERP operations. An administrator can turn it on when its required ERP modules are active.", "/settings/connectors/"],
  ],
  relationships: [
    ["module", "can require another", "module", "can be required by another"],
    ["module-activation", "determines availability of an", "module", "can be made available through"],
    ["connector", "can bring outside records into an", "module", "can accept outside records through a"],
    ["connector", "can require an active", "module", "can be required by a"],
    ["menu-preferences", "can hide an", "module", "can be hidden through"],
  ],
};
