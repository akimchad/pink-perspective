export interface Category {
  id: string;
  label: string;
  /** MaterialCommunityIcons glyph. */
  icon: string;
  sample: string;
  /** A ready motion so the debate can start instantly, even before AI topics load. */
  motion: string;
}

export const CATEGORIES: Category[] = [
  { id: 'Philosophy', label: 'Philosophy', icon: 'brain', sample: 'Does free will exist?', motion: 'Free will is an illusion' },
  { id: 'Technology', label: 'Technology', icon: 'chip', sample: 'Will AI replace human jobs?', motion: 'AI will create more jobs than it destroys' },
  { id: 'Society', label: 'Society', icon: 'earth', sample: 'Should social media be banned?', motion: 'Social media should be banned for under-16s' },
  { id: 'Ethics', label: 'Ethics', icon: 'scale-balance', sample: 'Is lying ever justified?', motion: 'Lying is sometimes the right thing to do' },
  { id: 'Science', label: 'Science', icon: 'flask-outline', sample: 'Is space exploration worth it?', motion: 'Space exploration is worth the cost' },
  { id: 'Economics', label: 'Economics', icon: 'chart-line', sample: 'Should we work 4 days a week?', motion: 'A four-day work week should be standard' },
];

export const categoryById = (id?: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]!;
