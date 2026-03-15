import React, { useState, useCallback } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ParameterDef } from '../types/ParameterDef';
import { SliderRow } from './SliderRow';
import { LinkToggle } from './LinkToggle';

interface Props {
  groupName: string;
  params: ParameterDef[];
  conflictIds: string[];
}

// Determine linkable pairs within a group
function getLinkablePairs(params: ParameterDef[]): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const p of params) {
    if (p.linkedWith && !seen.has(p.id) && !seen.has(p.linkedWith)) {
      const partner = params.find(q => q.id === p.linkedWith);
      if (partner) {
        pairs.push([p.id, partner.id]);
        seen.add(p.id);
        seen.add(partner.id);
      }
    }
  }
  return pairs;
}

export const SliderGroup = React.memo(({ groupName, params, conflictIds }: Props) => {
  const [collapsed, setCollapsed] = useState(false);
  const toggle = useCallback(() => setCollapsed(c => !c), []);
  const pairs = getLinkablePairs(params);

  return (
    <div className="mb-2">
      {/* Header */}
      <button
        onClick={toggle}
        className="w-full flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider hover:text-slate-200 hover:bg-white/5 rounded transition-colors"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
        {groupName}
        <span className="ml-auto text-slate-600 normal-case font-normal">{params.length} params</span>
      </button>

      {!collapsed && (
        <div className="ml-1">
          {params.map(param => (
            <React.Fragment key={param.id}>
              <SliderRow param={param} conflictIds={conflictIds} isLive={false} />
              {/* Show link toggle after the first of each pair */}
              {pairs.find(([left]) => left === param.id) && (
                <LinkToggle
                  leftId={param.id}
                  rightId={param.linkedWith!}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
});
SliderGroup.displayName = 'SliderGroup';
