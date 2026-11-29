import React, { useMemo } from 'react';
import { Character, PortraitDNA } from '../types/game';
import { renderPortraitSVG } from '../visuals/portrait';

interface Props {
  character?: Character;
  dna?: PortraitDNA;
  age?: number;
  isAlive?: boolean;
  customImageUrl?: string;
  size?: number;
  className?: string;
  regimeOutfitOverride?: PortraitDNA['outfit'];
}

export const PortraitAvatar: React.FC<Props> = ({
  character,
  dna,
  age,
  isAlive,
  customImageUrl,
  size = 56,
  className = '',
  regimeOutfitOverride,
}) => {
  const effectiveDna = character?.dna || dna;
  const effectiveAge = character?.age ?? age ?? 40;
  const effectiveAlive = character ? character.isAlive : isAlive !== false;

  const svgMarkup = useMemo(() => {
    if (customImageUrl || !effectiveDna) return '';
    return renderPortraitSVG(effectiveDna, effectiveAge, {
      isAlive: effectiveAlive,
      regimeOutfitOverride,
    });
  }, [customImageUrl, effectiveDna, effectiveAge, effectiveAlive, regimeOutfitOverride]);

  if (customImageUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`overflow-hidden rounded border border-slate-700/80 bg-slate-900 shrink-0 ${className}`}
      >
        <img src={customImageUrl} alt="Avatar" className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`overflow-hidden rounded border border-slate-700/80 bg-slate-900 shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};
