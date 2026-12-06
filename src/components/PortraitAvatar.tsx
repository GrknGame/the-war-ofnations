import React, { useMemo } from 'react';
import { Character, PortraitDNA } from '../types/game';
import { derivePortraitMood, PortraitMood, PortraitRenderStyle, renderPortraitSVG } from '../visuals/portrait';

interface Props {
  character?: Character;
  dna?: PortraitDNA;
  age?: number;
  isAlive?: boolean;
  customImageUrl?: string;
  size?: number;
  className?: string;
  regimeOutfitOverride?: PortraitDNA['outfit'];
  portraitStyle?: PortraitRenderStyle;
  mood?: PortraitMood;
  flagColors?: [string, string];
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
  portraitStyle = 'realistic',
  mood,
  flagColors,
}) => {
  const effectiveDna = character?.dna || dna;
  const effectiveAge = character?.age ?? age ?? 40;
  const effectiveAlive = character ? character.isAlive : isAlive !== false;
  const effectiveMood = mood || derivePortraitMood(character?.psych);

  const svgMarkup = useMemo(() => {
    if (customImageUrl || !effectiveDna) return '';
    return renderPortraitSVG(effectiveDna, effectiveAge, {
      isAlive: effectiveAlive,
      regimeOutfitOverride,
      style: portraitStyle,
      mood: effectiveMood,
      flagColors,
    });
  }, [customImageUrl, effectiveDna, effectiveAge, effectiveAlive, regimeOutfitOverride, portraitStyle, effectiveMood, flagColors]);

  const sharedFrame = 'overflow-hidden rounded border border-amber-500/45 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.16)] bg-slate-900 shrink-0';

  if (customImageUrl) {
    return (
      <div style={{ width: size, height: size }} className={`${sharedFrame} ${className}`}>
        <img src={customImageUrl} alt="Avatar" className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`${sharedFrame} ${className}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};
