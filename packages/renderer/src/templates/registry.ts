import type { ComponentType } from 'react';
import type { PortfolioTemplateId } from '@devfolio/shared';
import type { TemplateProps } from './_chrome';
import { AuroraTemplate } from './Aurora';
import { MinimalTemplate } from './Minimal';
import { EditorialTemplate } from './Editorial';
import { TerminalTemplate } from './Terminal';
import { RetroOSTemplate } from './RetroOS';
import { DimensionTemplate } from './Dimension';
import { BrutalistTemplate } from './Brutalist';
import { GlitchTemplate } from './Glitch';
import { ArcadeTemplate } from './Arcade';
import { ProofTemplate } from './Proof';

export const portfolioTemplateRegistry: Record<
  PortfolioTemplateId,
  ComponentType<TemplateProps>
> = {
  proof: ProofTemplate,
  aurora: AuroraTemplate,
  minimal: MinimalTemplate,
  editorial: EditorialTemplate,
  terminal: TerminalTemplate,
  'retro-os': RetroOSTemplate,
  dimension: DimensionTemplate,
  brutalist: BrutalistTemplate,
  glitch: GlitchTemplate,
  arcade: ArcadeTemplate,
};
