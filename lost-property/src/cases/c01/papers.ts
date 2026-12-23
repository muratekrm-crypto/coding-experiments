/** Case 1: only the tag. The slips are claimSlip('c01.sidney') and claimSlip('c01.silas'). Words: strings/en/papers1.json. */
import type { Doc } from '../../paper/index.ts';
import { tag } from '../../things/forms.ts';

export const PAPERS: Record<string, Doc> = { 'c01.teeth.tag': tag('c01.teeth') };
