export default {
  concepts: [
    ["discussion", "Discussion", "A conversation visible to its audience, with a subject and a history of messages.", "/collaboration/shared/"],
    ["message", "Discussion message", "One contribution to an internal discussion.", "/collaboration/shared/"],
    ["revision", "Message revision", "A retained version showing how a discussion message changed.", "/collaboration/shared/"],
    ["project-discussion", "Project discussion", "A discussion about one project, visible to people with access to it.", "/collaboration/projects/"],
  ],
  relationships: [
    ["message", "is posted in a", "discussion", "can contain a"],
    ["revision", "preserves an earlier version of a", "message", "can have its earlier wording preserved in a"],
    ["project-discussion", "is a kind of", "discussion", "can be a"],
    ["project-discussion", "is about a", "project", "can be discussed in a"],
  ],
};
