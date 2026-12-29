import { Bike, Pill, ShoppingBasket, type LucideIcon } from 'lucide-react';

/**
 * Promo cards of the home page ("أحدث العروض"). The backend has no offers yet, so these are
 * written here. `image` (any URL) replaces the icon when set; `endsAt` shows the "ينتهي ..." tag when set.
 */
export interface HomeOffer {
  id: string;
  /** 'custom-order' opens the custom order (طلب خاص) instead of filtering by category. */
  kind?: 'custom-order';
  title: string;
  /** Small line over the title. */
  subtitle: string;
  /** Line under the title; `highlight` follows it in the card's color. */
  line?: string;
  /** Highlighted text, e.g. "توصيل سريع". */
  highlight?: string;
  /** Filters the store list to the category with this icon key when tapped. null = all. */
  categoryIcon: string | null;
  image?: string;
  endsAt?: string;
  /** The card's icon and its color (a CSS color, so it follows the palette). */
  icon: LucideIcon;
  color: string;
}

export const HOME_OFFERS: HomeOffer[] = [
  {
    id: 'custom-order',
    kind: 'custom-order',
    title: 'مش لاقي اللي نفسك فيه؟',
    subtitle: 'طلب خاص',
    line: 'اكتبلنا عايز إيه، ',
    highlight: 'واحنا نجيبهولك',
    categoryIcon: null,
    icon: Bike,
    color: 'var(--color-brand-ink)',
  },
  {
    id: 'market',
    title: 'سوبر ماركت لحد باب البيت',
    subtitle: 'طلبات البيت بتوصل في أسرع وقت',
    highlight: 'توصيل سريع',
    categoryIcon: 'supermarket',
    icon: ShoppingBasket,
    color: 'var(--color-series-2)',
  },
  {
    id: 'pharmacy',
    title: 'صيدليات MARID Egypt',
    subtitle: 'دواك يوصلك من أقرب صيدلية',
    highlight: 'على مدار اليوم',
    categoryIcon: 'pharmacy',
    icon: Pill,
    color: 'var(--color-series-3)',
  },
];
