import React, { useCallback } from 'react';
import { Link2, Link2Off } from 'lucide-react';
import { useDebugStore } from '../store/useDebugStore';

interface Props {
  leftId: string;
  rightId: string;
}

export const LinkToggle = React.memo(({ leftId, rightId }: Props) => {
  const isLinked = useDebugStore(s => s.linkedPairs.has(leftId));
  const toggleLink = useDebugStore(s => s.toggleLink);

  const handleToggle = useCallback(() => toggleLink(leftId), [leftId, toggleLink]);

  return (
    <div className="flex justify-center py-0.5">
      <button
        onClick={handleToggle}
        className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors ${
          isLinked
            ? 'bg-blue-600/40 text-blue-300 hover:bg-blue-600/60'
            : 'bg-slate-700/50 text-slate-500 hover:text-slate-300'
        }`}
        title={isLinked ? `Unlink ${leftId} ↔ ${rightId}` : `Link ${leftId} ↔ ${rightId}`}
      >
        {isLinked ? <Link2 size={10} /> : <Link2Off size={10} />}
        <span>{isLinked ? 'Linked' : 'Link L/R'}</span>
      </button>
    </div>
  );
});
LinkToggle.displayName = 'LinkToggle';
