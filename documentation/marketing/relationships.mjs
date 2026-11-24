export default {
  concepts: [
    ["subscriber", "Subscriber", "A person with a subscription record and evidence of their mailing preference.", "/marketing/subscribers/"],
    ["mailing", "Mailing", "A prepared message with an audience selected for local capture.", "/marketing/mailings/"],
    ["recipient", "Mailing recipient", "One subscriber's place in a particular mailing audience.", "/marketing/mailings/"],
    ["delivery-event", "Mailing event", "A capture or simulated engagement recorded for one recipient.", "/marketing/mailings/"],
  ],
  relationships: [
    ["subscriber", "records the mailing choice of a", "person", "can enroll as a"],
    ["recipient", "belongs to a", "mailing", "can include a"],
    ["recipient", "represents a selected", "subscriber", "can be included as a"],
    ["delivery-event", "records what happened for a", "recipient", "can have a"],
    ["recipient", "can have a simulated reply linked to a CRM", "follow-up", "can be linked to a reply from a"],
  ],
};
