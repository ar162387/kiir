"use client";
import PageHero from "@/components/PageHero";
import type {PageHero as Hero} from "@/lib/cms/page-hero";
import {useTransition} from "react";
import {useRouter} from "next/navigation";
import ScrollArchive,{archiveEndpoint} from "@/components/ScrollArchive";
import NavigationFeedback from "@/components/NavigationFeedback";
import {localePath} from "@/lib/locale-path";

import Link from "@/components/LocalizedLink";
import { useLanguage } from "@/components/LanguageProvider";
import ContentMoodboard from "@/components/ContentMoodboard";
import type { ContentItem } from "@/lib/types";

export default function ArchiveClient({
  hero,basePath,
  titleEn,
  titleUr,
  descriptionEn,
  descriptionUr,
  items,
  total,
  page,
  pageCount,
  categoryFilter,
  publicationKind = "all",
  dateFilter = "",
  showPublicationFilters = false,
  eventFilters,
}: {
  hero?:Hero;
  basePath: string;
  titleEn: string;
  titleUr: string;
  descriptionEn: string;
  descriptionUr: string;
  items: ContentItem[];
  total: number;
  page: number;
  pageCount: number;
  categoryFilter: string | "all";
  publicationKind?: string | "all";
  dateFilter?: string;
  showPublicationFilters?: boolean;
  eventFilters?:{month?:number;year?:number;years:number[]};
}) {
  const { t, isUr, pick } = useLanguage();
  const router=useRouter();const[pending,startTransition]=useTransition();

  const archiveHref = (kind: string, date: string) => {
    const params = new URLSearchParams();
    if (kind !== "all") params.set("kind", kind);
    if (date) params.set("date", date);
    const query = params.toString();
    return localePath(`${basePath}${query ? `?${query}` : ""}`,isUr?'ur':'en');
  };
  const pageHref = (n: number,month=eventFilters?.month,year=eventFilters?.year) => {
    const params = new URLSearchParams();
    if (categoryFilter !== "all") params.set("category", categoryFilter);
    if (publicationKind !== "all") params.set("kind", publicationKind);
    if (dateFilter) params.set("date", dateFilter);
    if(month)params.set("month",String(month));
    if(year)params.set("year",String(year));
    if (n > 1) params.set("page", String(n));
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };

  const months=new Intl.DateTimeFormat(isUr?"ur-PK":"en-GB",{month:"long",timeZone:"UTC"});
  const selectPeriod=(month:number,year:number)=>startTransition(()=>router.push(localePath(pageHref(1,month,year),isUr?"ur":"en")));

  return (
    <div className="animate-[kiirFade_220ms_ease_both]">
      <NavigationFeedback pending={pending}/>
      <PageHero hero={hero}>
        <div className="mx-auto max-w-[1520px] px-4 py-10 sm:px-6 sm:py-12">
          <h1 className={isUr ? "m-0 font-urdu text-[32px] leading-[2] text-navy" : "m-0 font-serif text-[clamp(30px,4vw,46px)] leading-[1.08] tracking-[-0.02em] text-navy"}>
            {pick(titleEn, titleUr)}
          </h1>
          <p className={isUr ? "mt-3 max-w-[60ch] font-urdu text-sm leading-[2.2] text-slate" : "mt-3 max-w-[60ch] text-[15px] leading-relaxed text-slate"}>
            {pick(descriptionEn, descriptionUr)}
          </p>
        </div>
      </PageHero>

      <div className="mx-auto max-w-[1520px] px-4 py-7.5 pb-16 sm:px-6">
        {eventFilters ? <div className="flex flex-wrap items-center gap-3 border-b border-line pb-5.5">
          <label>{pick("Month","مہینہ")} <select className="border border-line bg-surface px-3 py-2" value={eventFilters.month??0} onChange={event=>selectPeriod(Number(event.target.value),eventFilters.year??0)}>
            <option value={0}>{pick("All months","تمام مہینے")}</option>
            {Array.from({length:12},(_,index)=><option key={index} value={index+1}>{months.format(new Date(Date.UTC(2000,index,1)))}</option>)}
          </select></label>
          <label>{pick("Year","سال")} <select className="border border-line bg-surface px-3 py-2" value={eventFilters.year??0} onChange={event=>selectPeriod(eventFilters.month??0,Number(event.target.value))}>
            <option value={0}>{pick("All years","تمام سال")}</option>
            {[...new Set([...eventFilters.years,...(eventFilters.year?[eventFilters.year]:[])])].sort((a,b)=>b-a).map(year=><option key={year} value={year}>{year}</option>)}
          </select></label>
          <span className="ms-auto font-mono text-[10.5px] text-muted">{total} {t.items}</span>
        </div> : showPublicationFilters ? <div className="flex flex-wrap items-center gap-3 border-b border-line pb-5.5">
          <label className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-teal">Publication type
            <select value={publicationKind} onChange={(event) => { startTransition(()=>router.push(archiveHref(event.target.value, dateFilter))); }} className="ml-2 border border-line bg-surface px-3 py-2 font-sans text-[14px] normal-case tracking-normal text-navy">
              <option value="all">All publications</option><option value="reports">Reports</option><option value="opinion-articles">Opinion Articles</option><option value="research-papers">Research Papers</option><option value="short-stories">Short Stories</option><option value="newsletters">Newsletters</option>
            </select>
          </label>
          <label className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-teal">Date
            <input type="date" value={dateFilter} onChange={(event) => { startTransition(()=>router.push(archiveHref(publicationKind, event.target.value))); }} className="ml-2 border border-line bg-surface px-3 py-2 font-sans text-[14px] normal-case tracking-normal text-navy" aria-label="Filter publications by date" />
          </label>
          <span className="flex-1" /><span className="font-mono text-[10.5px] text-muted">{total} {t.items}</span>
        </div> : <div className="flex justify-end border-b border-line pb-5.5"><span className="font-mono text-[10.5px] text-muted">{total} {t.items}</span></div>}

        <ScrollArchive key={pageHref(page)} initial={items} page={page} more={page<pageCount} ur={isUr}
          endpoint={archiveEndpoint(eventFilters?'events':'publications',pageHref(page))}
          render={entries=>entries.length?<ContentMoodboard items={entries}/>:<p className="py-16 text-center text-sm text-muted">—</p>}
          fallback={pageCount > 1 && (
          <nav aria-label="Pagination" className="mt-11 flex flex-wrap items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                prefetch={false}
                href={pageHref(n)}
                aria-current={page === n ? "page" : undefined}
                className={`grid h-10 w-10 place-items-center border font-mono text-xs ${
                  page === n ? "border-navy bg-navy text-canvas" : "border-line text-slate hover:border-navy/40"
                }`}
              >
                {n}
              </Link>
            ))}
          </nav>
        )}/>

      </div>
    </div>
  );
}
