# Egypt Cranes — Trilingual Translation Review Checklist (`ar` / `en` / `zh`)

## Quality Control Rules
1. **Data Model & Public Fallback**: Every trilingual content field uses `{ ar, en, zh, status: { ar, en, zh } }` (`"draft" | "reviewed"`). Only `"reviewed"` translations are rendered publicly by `resolvePublicText()`; `"draft"` fields automatically fall back to English until a native speaker marks them `"reviewed"`.
2. **Machine / AI Translation Rule**: Any machine- or AI-generated translation is **always saved as `"draft"`** via `saveMachineDraftTranslation()`.
3. **Do Not Translate**: Manufacturer brand names (`DEMAG`, `LIEBHERR`, `GROVE`, `HITACHI`, `KRUPP`, `Sumitomo`, `GOTTWALD`), crane model numbers (`XGC800-1`, `LR1650`, `CC2800-1`, `LR1400/2`, `CC1200`, `CC1100`, `LR1160`, `LR1200`), ISO codes (`ISO 9001:2015`, `ISO 14001:2015`, `ISO 45001:2018`), phone numbers (`+20 100 818 1125`, `+20 2 2417 5419`), emails (`info@egyptcranes.com`), and URLs.
4. **Digits & Casing**: Use **Western digits (`0-9`)** across all 3 languages (`ar`, `en`, `zh`). Never force `uppercase` or wide Latin letter-spacing in Arabic or Chinese.

---

## Special Section 1: Verified Technical Glossary (Consistency Sign-Off)

| Concept (EN) | Arabic Term (`ar`) | Chinese Glossary Term (`zh`) | `ar` Status | `en` Status | `zh` Status | Native QA Sign-Off |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| Crane / Cranes | ونش / أوناش | 起重机 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [ ] zh` |
| Crane Rental | تأجير الأوناش | 起重机租赁 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Crane Sales | مبيعات الأوناش | 起重机销售 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Crawler Crane | ونش زاحف / أوناش زاحفة | 履带式起重机 | `reviewed` | `reviewed` | `reviewed` | `[x] ar  [x] en  [x] zh` |
| All-Terrain Crane | ونش جميع التضاريس / أوناش جميع التضاريس | 全地形起重机 | `reviewed` | `reviewed` | `reviewed` | `[x] ar  [x] en  [x] zh` |
| Lattice Boom Crane | أوناش بذراع شبكي | 格构臂起重机 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Truck-Mounted Crane | أوناش محملة على شاحنات | 汽车起重机 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Rough Terrain Crane | أوناش للطرق الوعرة | 越野轮胎式起重机 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Lift Planning | تخطيط الرفع | 吊装方案 | `reviewed` | `reviewed` | `reviewed` | `[x] ar  [x] en  [x] zh` |
| Nuclear Power Plant | محطة نووية | 核电站 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Wastewater Station | محطة صرف صحي | 污水处理/排水泵站 | `reviewed` | `reviewed` | `reviewed` | `[ ] ar  [x] en  [x] zh` |
| Egypt | مصر | 埃及 | `reviewed` | `reviewed` | `reviewed` | `[x] ar  [x] en  [x] zh` |
| Cairo | القاهرة | 开罗 | `reviewed` | `reviewed` | `reviewed` | `[x] ar  [x] en  [x] zh` |

---

## Special Section 2: Project Names & Sectors (`src/data/projects.seed.json`)

### Project Sectors
| Sector Key | English (`en`) | Arabic (`ar`) | Chinese (`zh`) | `ar` Status | `en` Status | `zh` Status |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| `sectors.construction` | Construction | الإنشاءات والمباني | 建筑工程 | `draft` | `reviewed` | `draft` |
| `sectors.roads-bridges` | Roads, Tunnels & Bridges | الطرق والأنفاق والكباري | 道路、隧道与桥梁 | `draft` | `reviewed` | `draft` |
| `sectors.power-stations` | Power Stations | محطات توليد الطاقة | 发电站 | `draft` | `reviewed` | `draft` |
| `sectors.oil-gas` | Oil, Gas & Petrochemicals | البترول والغاز والبتروكيماويات | 石油、天然气与石化 | `draft` | `reviewed` | `draft` |
| `sectors.marine` | Marine Jetties & Sea Water | الأرصفة البحرية والموانئ | 海运码头与涉水工程 | `draft` | `reviewed` | `draft` |
| `sectors.industrial` | Industrial Facilities | المنشآت الصناعية | 工业设施 | `draft` | `reviewed` | `draft` |
| `sectors.water-wastewater` | Water & Wastewater Stations | محطات المياه والصرف الصحي | 水厂与污水处理/排水泵站 | `reviewed` | `reviewed` | `reviewed` |

### Project Records (`name` + `summary`)
| Project ID | English (`en`) | Arabic (`ar`) | Chinese (`zh`) | `name` Status (`ar/en/zh`) | `summary` Status (`ar/en/zh`) |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `el-dabaa-nuclear` | El Dabaa Nuclear Power Plant | مشروع محطة الضبعة النووية | 达巴核电站 | `reviewed / reviewed / draft` | `draft / reviewed / draft` |
| `rod-el-farag-axis` | Rod El Farag Axis | مشروع محور روض الفرج | 罗德法拉格轴线桥梁项目 | `reviewed / reviewed / draft` | `draft / reviewed / draft` |
| `el-zomor-canal` | El Zomor Canal | مشروع ترعة الزمر | 祖穆尔运河项目 | `reviewed / reviewed / draft` | `draft / reviewed / draft` |
| `bahr-el-baqar-wastewater` | Bahr El Baqar Wastewater Station | محطة صرف بحر البقر | 巴赫尔·巴卡尔污水处理/排水泵站 | `reviewed / reviewed / draft` | `draft / reviewed / draft` |
| `10th-ramadan-wastewater` | 10th of Ramadan Wastewater Station | محطة صرف العاشر من رمضان | 斋月十日城污水处理/排水泵站 | `reviewed / reviewed / draft` | `draft / reviewed / draft` |
| `north-giza-power-station` | North Giza Power Station | محطة كهرباء شمال الجيزة | 北吉萨发电站 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `el-sokhna-power-station` | El Sokhna Power Station | محطة كهرباء العين السخنة | 苏赫奈泉发电站 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `zafarana-wind-farm` | Zafarana Wind Farm | مزرعة رياح الزعفرانة | 扎法拉纳风电场 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `zohr-oil-field` | Zohr Gas & Oil Field | حقل ظهر للغاز | 佐尔油气田 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `mostorod-refinery` | Mostorod Refinery | مصفاة مسطرد للبترول | 莫斯托罗德炼油厂 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `grand-egyptian-museum` | Grand Egyptian Museum | المتحف المصري الكبير | 大埃及博物馆 | `draft / reviewed / draft` | `draft / reviewed / draft` |
| `sukari-gold-mine` | Sukari Gold Mine | منجم السكري للذهب | 苏卡里金矿 | `draft / reviewed / draft` | `draft / reviewed / draft` |

---

## Special Section 3: CMS Data Records (`company.json`, `content.seed.json`, `fleet.seed.json`, `media.seed.ts`)

| Collection / File | Key / Record ID | Field | `ar` Status | `en` Status | `zh` Status |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `company.json` | `name` | Brand Name | `reviewed` | `reviewed` | `reviewed` |
| `company.json` | `legalName` | Legal Name | `reviewed` | `reviewed` | `draft` |
| `company.json` | `companyType` | Corporate Entity Type | `reviewed` | `reviewed` | `draft` |
| `company.json` | `quotationSla` | SLA Notice | `draft` | `reviewed` | `draft` |
| `company.json` | `contact.address` | HQ Street Address | `reviewed` | `reviewed` | `draft` |
| `fleet.seed.json` | `categories[0..4]` | Category Titles (5) | `reviewed` | `reviewed` | `reviewed` |
| `fleet.seed.json` | `items[0..7]` | Brand / Model / Capacity | `reviewed` | `reviewed` | `reviewed` |
| `content.seed.json` | `heroSlides[0..3]` | `alt` | `draft` | `reviewed` | `draft` |
| `content.seed.json` | `services[0..2]` | `title` | `reviewed` | `reviewed` | `reviewed` |
| `content.seed.json` | `services[3]` | `title` (Transport) | `draft` | `reviewed` | `draft` |
| `content.seed.json` | `services[0..3]` | `description` | `draft` | `reviewed` | `draft` |
| `content.seed.json` | `articles[0..2]` | `title`, `category` | `draft` | `reviewed` | `draft` |
| `content.seed.json` | `articles[0..2]` | `excerpt`, `body` | `draft` | `draft` | `draft` |
| `content.seed.json` | `testimonials[0..1]` | `role`, `quote` | `draft` | `reviewed` | `draft` |
| `content.seed.json` | `faqs[0..4]` | `question`, `answer` | `draft` | `reviewed` | `draft` |
| `media.seed.ts` | `MEDIA_GALLERY_ITEMS[0..4]` | `alt` | `draft` | `reviewed` | `draft` |

---

## Complete UI Locale Key Inventory (`src/i18n/locales/{ar,en,zh}.json`)

| Namespace | Key | `ar` Status | `en` Status | `zh` Status | QA Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `brand` | `brand.name` | `reviewed` | `reviewed` | `reviewed` | Keep brand identity consistent |
| `brand` | `brand.legalName` | `reviewed` | `reviewed` | `draft` | Egyptian joint-stock legal name |
| `brand` | `brand.tagline` | `draft` | `reviewed` | `draft` | "Moving Giants Since 1990" |
| `brand` | `brand.subTagline` | `draft` | `reviewed` | `draft` | "Lift Higher, Build Greater" |
| `brand` | `brand.copyright` | `draft` | `reviewed` | `draft` | Western year `2026` |
| `nav` | `nav.home` | `reviewed` | `reviewed` | `draft` | Top/footer link |
| `nav` | `nav.about` | `reviewed` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.ourHistory` | `draft` | `reviewed` | `draft` | About submenu |
| `nav` | `nav.ourTeam` | `draft` | `reviewed` | `draft` | About submenu |
| `nav` | `nav.certificates` | `draft` | `reviewed` | `draft` | Keep `(ISO)` untranslated |
| `nav` | `nav.projects` | `reviewed` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.listView` | `draft` | `reviewed` | `draft` | Projects submenu |
| `nav` | `nav.mapView` | `draft` | `reviewed` | `draft` | Projects submenu |
| `nav` | `nav.services` | `reviewed` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.craneRental` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.craneSales` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.liftPlanning` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.transport` | `draft` | `reviewed` | `draft` | Services submenu |
| `nav` | `nav.equipment` | `draft` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.crawler` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.allTerrain` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.latticeBoom` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.truckMounted` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.roughTerrain` | `reviewed` | `reviewed` | `reviewed` | Glossary match |
| `nav` | `nav.sheq` | `draft` | `reviewed` | `draft` | Keep `SHEQ` acronym |
| `nav` | `nav.media` | `draft` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.gallery` | `draft` | `reviewed` | `draft` | Media submenu |
| `nav` | `nav.articles` | `draft` | `reviewed` | `draft` | Media submenu |
| `nav` | `nav.blog` | `draft` | `reviewed` | `draft` | Blog route label |
| `nav` | `nav.careers` | `draft` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.contact` | `reviewed` | `reviewed` | `draft` | Menu item |
| `nav` | `nav.bookCrane` | `draft` | `reviewed` | `draft` | Header & Hero CTA |
| `nav` | `nav.openMenu` | `draft` | `reviewed` | `draft` | ARIA label |
| `nav` | `nav.closeMenu` | `draft` | `reviewed` | `draft` | ARIA label |
| `nav` | `nav.backToMenu` | `draft` | `reviewed` | `draft` | Submenu back button |
| `nav` | `nav.sitemap` | `draft` | `reviewed` | `draft` | Footer nav ARIA label |
| `nav` | `nav.submenu` | `draft` | `reviewed` | `draft` | Submenu chevron ARIA suffix |
| `nav` | `nav.languageLabel` | `draft` | `reviewed` | `draft` | Language group ARIA label |
| `seo` | `seo.ogLocale` | `reviewed` | `reviewed` | `reviewed` | `ar_EG` / `en_US` / `zh_CN` |
| `seo` | `seo.defaultDescription` | `draft` | `reviewed` | `draft` | Verify `100+ / 250+ / 800T / 35+ / 24/7` |
| `seo` | `seo.jsonLdDescription` | `draft` | `reviewed` | `draft` | Schema.org LocalBusiness |
| `seo` | `seo.pages.home.{title,description}` | `draft` | `reviewed` | `draft` | Meta title + description |
| `seo` | `seo.pages.about.{title,description}` | `draft` | `reviewed` | `draft` | ISO 9001/14001/45001 only |
| `seo` | `seo.pages.fleet.{title,description}` | `draft` | `reviewed` | `draft` | Glossary crane categories |
| `seo` | `seo.pages.services.{title,description}` | `draft` | `reviewed` | `draft` | Glossary service names |
| `seo` | `seo.pages.projects.{title,description}` | `draft` | `reviewed` | `draft` | Includes nuclear + wastewater |
| `seo` | `seo.pages.sheq.{title,description}` | `draft` | `reviewed` | `draft` | No OHSAS 18001 |
| `seo` | `seo.pages.media.{title,description}` | `draft` | `reviewed` | `draft` | Gallery & articles |
| `seo` | `seo.pages.blog.{title,description}` | `draft` | `reviewed` | `draft` | Blog index & posts |
| `seo` | `seo.pages.careers.{title,description}` | `draft` | `reviewed` | `draft` | Careers meta |
| `seo` | `seo.pages.contact.{title,description}` | `draft` | `reviewed` | `draft` | Address + 48h SLA |
| `home` | `home.aboutTeaserTitle` | `draft` | `reviewed` | `draft` | Largest fleet in MENA |
| `home` | `home.aboutTeaserBody` | `draft` | `reviewed` | `draft` | Figures `100+`, `800T`, `250+` |
| `home` | `home.brandsTitle` | `draft` | `reviewed` | `draft` | Manufacturers strip heading |
| `home` | `home.fleetSectionTitle` | `draft` | `reviewed` | `draft` | Fleet section heading |
| `home` | `home.servicesSectionTitle` | `draft` | `reviewed` | `draft` | Services section heading |
| `home` | `home.sectorsSectionTitle` | `draft` | `reviewed` | `draft` | Sectors section heading |
| `home` | `home.testimonialsTitle` | `draft` | `reviewed` | `draft` | Testimonials heading |
| `home` | `home.blogTeaserTitle` | `draft` | `reviewed` | `draft` | Blog teaser heading |
| `home` | `home.faqTitle` | `draft` | `reviewed` | `draft` | FAQ heading |
| `home` | `home.contactStripTitle` | `draft` | `reviewed` | `draft` | `24/7` contact strip |
| `about` | `about.title` | `draft` | `reviewed` | `draft` | PageHero title |
| `about` | `about.tabs.{history,team,certificates}` | `draft` | `reviewed` | `draft` | VerticalTab labels |
| `about` | `about.historyHeading` | `draft` | `reviewed` | `draft` | Company history heading |
| `about` | `about.historyBody` | `draft` | `reviewed` | `draft` | Company history copy |
| `about` | `about.teamNote` | `draft` | `reviewed` | `draft` | Pending team profiles notice |
| `about` | `about.certificatesIntro` | `draft` | `reviewed` | `draft` | ISO intro copy |
| `fleet` | `fleet.title` | `draft` | `reviewed` | `draft` | PageHero title |
| `fleet` | `fleet.unitsLabel` | `draft` | `reviewed` | `draft` | Unit counter label |
| `fleet` | `fleet.bookModel` | `draft` | `reviewed` | `draft` | Card CTA |
| `fleet` | `fleet.categoryEmptyNote` | `draft` | `reviewed` | `draft` | Unseeded models notice |
| `services` | `services.title` | `draft` | `reviewed` | `draft` | PageHero title |
| `services` | `services.requestService` | `draft` | `reviewed` | `draft` | Quotation CTA |
| `projects` | `projects.title` | `draft` | `reviewed` | `draft` | PageHero title |
| `projects` | `projects.tabs.{list,map}` | `draft` | `reviewed` | `draft` | VerticalTab labels |
| `projects` | `projects.allSectors` | `draft` | `reviewed` | `draft` | Sector filter reset |
| `projects` | `projects.coordinatesLabel` | `draft` | `reviewed` | `draft` | Card coordinate label |
| `sheq` | `sheq.title` | `reviewed` | `reviewed` | `reviewed` | `SHEQ` acronym preserved |
| `sheq` | `sheq.tabs.{iso,inspections,policy}` | `draft` | `reviewed` | `draft` | VerticalTab labels |
| `sheq` | `sheq.{isoBody,inspectionsBody,policyBody}` | `draft` | `reviewed` | `draft` | ISO 9001/14001/45001 only |
| `media` | `media.title` | `draft` | `reviewed` | `draft` | PageHero title |
| `media` | `media.tabs.{articles,gallery}` | `draft` | `reviewed` | `draft` | VerticalTab labels |
| `media` | `media.filters.{all,crawler,allTerrain,lattice,truckMounted,roughTerrain,projects}` | `draft` | `reviewed` | `draft` | Category filters |
| `media` | `media.{readTime,readArticle,backToArticles,zoomImage,articleBodyPending}` | `draft` | `reviewed` | `draft` | Editorial controls & pending notice |
| `media` | `media.alts.{hero1..hero4,gallery1..gallery5}` | `draft` | `reviewed` | `draft` | Localized image alt descriptions |
| `careers` | `careers.{title,heading,body,emailAction,emailSubject}` | `draft` | `reviewed` | `draft` | Recruitment page & mailto subject |
| `contact` | `contact.{title,formHeading,officeHeading,mobileLabel,landlineLabel,emailLabel,addressLabel,hoursLabel,hoursValue}` | `draft` | `reviewed` | `draft` | HQ info & labels |
| `stats` | `stats.{cranes,projects,capacity,years,availability}` | `draft` | `reviewed` | `draft` | `100+`, `250+`, `800T`, `35+`, `24/7` |
| `common` | `common.{bookAction,learnMore,close,previous,next,call,whatsapp,quote,quotationSla,address,detailsPending,viewAll,carousel,dismiss}` | `draft` | `reviewed` | `draft` | Shared buttons & messages |
| `whatsapp` | `whatsapp.prefill` | `draft` | `reviewed` | `draft` | Prefilled WhatsApp inquiry message |
| `booking` | `booking.{title,fullName,email,phone,company,selectCrane,selectCranePlaceholder,projectLocation,startDate,rentalDuration,maxLiftWeight,maxLiftHeight,additionalDetails,submit,submitting,success,error,rateLimit,required,invalidEmail,emailSubject,emailAutoReply}` | `draft` | `reviewed` | `draft` | Form labels, validation & email templates |
| `map` | `map.{apiKeyNotice,quotaNotice,switchKeyLink,quotaSuffix}` | `draft` | `reviewed` | `draft` | Map fallback & quota banner text |
| `errors` | `errors.{unexpected,reload}` | `draft` | `reviewed` | `draft` | ErrorBoundary fallback UI |
| `admin` | `admin.{title,verifyingSession,pendingModule}` | `draft` | `reviewed` | `draft` | Admin auth guard messages |
