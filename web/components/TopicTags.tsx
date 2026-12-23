import { styleOf, topicVars } from "@/lib/palette";

interface TopicTagsProps {
  topics: string[];
  active: string[];
  onToggle: (topic: string) => void;
}

/** One small button per topic, with its colour. A chosen one is filled. */
export default function TopicTags({ topics, active, onToggle }: TopicTagsProps) {
  return (
    <div className="topics" role="group" aria-label="Topics">
      {topics.map((topic) => (
        <button
          key={topic}
          type="button"
          aria-pressed={active.includes(topic)}
          style={topicVars(topic)}
          onClick={() => onToggle(topic)}
        >
          <i aria-hidden="true" />
          {styleOf(topic).label}
        </button>
      ))}
    </div>
  );
}
