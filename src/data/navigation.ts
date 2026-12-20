export interface NavSubItem {
  id: string;
  labelKey: string;
  path: string;
}

export interface NavItem {
  id: string;
  labelKey: string;
  path: string;
  children?: NavSubItem[];
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  {
    id: 'about',
    labelKey: 'nav.about',
    path: '/about',
    children: [
      { id: 'history', labelKey: 'nav.ourHistory', path: '/about#history' },
      { id: 'team', labelKey: 'nav.ourTeam', path: '/about#team' },
      { id: 'certificates', labelKey: 'nav.certificates', path: '/about#certificates' },
    ],
  },
  {
    id: 'projects',
    labelKey: 'nav.projects',
    path: '/projects',
    children: [
      { id: 'list', labelKey: 'nav.listView', path: '/projects#list' },
      { id: 'map', labelKey: 'nav.mapView', path: '/projects#map' },
    ],
  },
  {
    id: 'services',
    labelKey: 'nav.services',
    path: '/services',
    children: [
      { id: 'rental', labelKey: 'nav.craneRental', path: '/services#crane-rental' },
      { id: 'sales', labelKey: 'nav.craneSales', path: '/services#crane-sales' },
      { id: 'lift-planning', labelKey: 'nav.liftPlanning', path: '/services#lift-planning' },
      { id: 'transport', labelKey: 'nav.transport', path: '/services#transport' },
    ],
  },
  {
    id: 'equipment',
    labelKey: 'nav.equipment',
    path: '/fleet',
    children: [
      { id: 'crawler', labelKey: 'nav.crawler', path: '/fleet#crawler' },
      { id: 'all-terrain', labelKey: 'nav.allTerrain', path: '/fleet#all-terrain' },
      { id: 'lattice-boom', labelKey: 'nav.latticeBoom', path: '/fleet#lattice-boom' },
      { id: 'truck-mounted', labelKey: 'nav.truckMounted', path: '/fleet#truck-mounted' },
      { id: 'rough-terrain', labelKey: 'nav.roughTerrain', path: '/fleet#rough-terrain' },
    ],
  },
  {
    id: 'media',
    labelKey: 'nav.media',
    path: '/media',
    children: [
      { id: 'gallery', labelKey: 'nav.gallery', path: '/media#gallery' },
      { id: 'articles', labelKey: 'nav.articles', path: '/media#articles' },
    ],
  },
  {
    id: 'sheq',
    labelKey: 'nav.sheq',
    path: '/sheq',
  },
  {
    id: 'careers',
    labelKey: 'nav.careers',
    path: '/careers',
  },
  {
    id: 'contact',
    labelKey: 'nav.contact',
    path: '/contact',
  },
];
