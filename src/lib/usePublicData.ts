import { useEffect, useState } from 'react';
import contentSeed from '../data/content.seed.json';
import fleetSeed from '../data/fleet.seed.json';
import { MEDIA_GALLERY_ITEMS } from '../data/media.seed';
import projectsSeed from '../data/projects.seed.json';
import {
  fetchPublicSiteSettings,
  fetchReviewedArticleBySlug,
  fetchReviewedArticles,
  fetchReviewedFaqs,
  fetchReviewedFleet,
  fetchReviewedFleetCategories,
  fetchReviewedGallery,
  fetchReviewedProjectSectors,
  fetchReviewedProjects,
  fetchReviewedServices,
  fetchReviewedTestimonials,
  getDefaultSiteSettings,
} from './dataService';
import type {
  ArticleItem,
  FaqItem,
  FleetCategoryMeta,
  FleetItem,
  GalleryItem,
  ProjectItem,
  ProjectSectorMeta,
  PublicSiteSettings,
  ServiceItem,
  TestimonialItem,
} from './types';

function createCachedLoader<T>(fetcher: () => Promise<T>, initialValue: T) {
  let cached: T = initialValue;
  let hasResolved = false;
  let inflight: Promise<T> | null = null;

  return {
    getCurrent: () => cached,
    isResolved: () => hasResolved,
    reset: () => {
      hasResolved = false;
      inflight = null;
    },
    load: async (): Promise<T> => {
      if (hasResolved) return cached;
      if (!inflight) {
        inflight = fetcher()
          .then((res) => {
            cached = res;
            hasResolved = true;
            return res;
          })
          .finally(() => {
            inflight = null;
          });
      }
      return inflight;
    },
  };
}

const settingsLoader = createCachedLoader(
  fetchPublicSiteSettings,
  getDefaultSiteSettings()
);
const fleetCategoriesLoader = createCachedLoader(
  fetchReviewedFleetCategories,
  fleetSeed.categories as FleetCategoryMeta[]
);
const fleetLoader = createCachedLoader(
  fetchReviewedFleet,
  fleetSeed.items as FleetItem[]
);
const sectorsLoader = createCachedLoader(
  fetchReviewedProjectSectors,
  projectsSeed.sectors as ProjectSectorMeta[]
);
const projectsLoader = createCachedLoader(
  fetchReviewedProjects,
  projectsSeed.projects as ProjectItem[]
);
const servicesLoader = createCachedLoader(
  fetchReviewedServices,
  contentSeed.services as ServiceItem[]
);
const galleryLoader = createCachedLoader(
  fetchReviewedGallery,
  MEDIA_GALLERY_ITEMS as GalleryItem[]
);
const articlesLoader = createCachedLoader(
  fetchReviewedArticles,
  contentSeed.articles as ArticleItem[]
);
const testimonialsLoader = createCachedLoader(
  fetchReviewedTestimonials,
  contentSeed.testimonials as TestimonialItem[]
);
const faqsLoader = createCachedLoader(
  fetchReviewedFaqs,
  contentSeed.faqs as FaqItem[]
);

export function invalidatePublicDataCache(): void {
  settingsLoader.reset();
  fleetCategoriesLoader.reset();
  fleetLoader.reset();
  sectorsLoader.reset();
  projectsLoader.reset();
  servicesLoader.reset();
  galleryLoader.reset();
  articlesLoader.reset();
  testimonialsLoader.reset();
  faqsLoader.reset();
}

function useCachedResource<T>(loader: ReturnType<typeof createCachedLoader<T>>) {
  const [data, setData] = useState<T>(() => loader.getCurrent());
  const [loading, setLoading] = useState<boolean>(() => !loader.isResolved());

  useEffect(() => {
    let active = true;
    loader
      .load()
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loader]);

  return { data, loading };
}

export function useSiteSettings(): {
  settings: PublicSiteSettings;
  loading: boolean;
} {
  const { data, loading } = useCachedResource(settingsLoader);
  return { settings: data, loading };
}

export function useFleetData(): {
  categories: FleetCategoryMeta[];
  items: FleetItem[];
  loading: boolean;
} {
  const categoriesRes = useCachedResource(fleetCategoriesLoader);
  const itemsRes = useCachedResource(fleetLoader);
  return {
    categories: categoriesRes.data,
    items: itemsRes.data,
    loading: categoriesRes.loading || itemsRes.loading,
  };
}

export function useProjectsData(): {
  sectors: ProjectSectorMeta[];
  projects: ProjectItem[];
  loading: boolean;
} {
  const sectorsRes = useCachedResource(sectorsLoader);
  const projectsRes = useCachedResource(projectsLoader);
  return {
    sectors: sectorsRes.data,
    projects: projectsRes.data,
    loading: sectorsRes.loading || projectsRes.loading,
  };
}

export function useServicesData(): {
  services: ServiceItem[];
  loading: boolean;
} {
  const { data, loading } = useCachedResource(servicesLoader);
  return { services: data, loading };
}

export function useGalleryData(): {
  gallery: GalleryItem[];
  loading: boolean;
} {
  const { data, loading } = useCachedResource(galleryLoader);
  return { gallery: data, loading };
}

export function useArticlesData(): {
  articles: ArticleItem[];
  loading: boolean;
} {
  const { data, loading } = useCachedResource(articlesLoader);
  return { articles: data, loading };
}

export function useTestimonialsData(): {
  testimonials: TestimonialItem[];
  loading: boolean;
} {
  const { data, loading } = useCachedResource(testimonialsLoader);
  return { testimonials: data, loading };
}

export function useFaqsData(): {
  faqs: FaqItem[];
  loading: boolean;
} {
  const { data, loading } = useCachedResource(faqsLoader);
  return { faqs: data, loading };
}

export function useArticleBySlug(slug: string | undefined): {
  article: ArticleItem | undefined;
  index: number;
  loading: boolean;
} {
  const { articles } = useArticlesData();
  const initialIdx = slug
    ? articles.findIndex((a) => a.slug === slug)
    : -1;
  const [article, setArticle] = useState<ArticleItem | undefined>(
    initialIdx >= 0 ? articles[initialIdx] : undefined
  );
  const [loading, setLoading] = useState<boolean>(Boolean(slug));

  useEffect(() => {
    if (!slug) {
      setArticle(undefined);
      setLoading(false);
      return;
    }
    let active = true;
    fetchReviewedArticleBySlug(slug)
      .then((res) => {
        if (active) {
          setArticle(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const resolvedIndex = slug
    ? articles.findIndex((a) => a.slug === slug)
    : -1;

  return {
    article,
    index: resolvedIndex >= 0 ? resolvedIndex : 0,
    loading,
  };
}
