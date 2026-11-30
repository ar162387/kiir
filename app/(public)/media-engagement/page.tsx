import {PublicMediaIndex} from '@/components/gallery/PublicMedia';
import {pageMetadata} from '@/lib/seo';
import {paginatedPath} from '@/lib/seo-content';
export async function generateMetadata({searchParams}:{searchParams:Promise<{page?:string}>}){
 return pageMetadata(paginatedPath('/media-engagement',(await searchParams).page),'Media Engagement','میڈیا میں شرکت','Watch KIIR interviews, podcasts and videos.');
}
export default async function Page({searchParams}:{searchParams:Promise<{page?:string}>}){
 return <PublicMediaIndex kind="media-engagement" pageParam={(await searchParams).page}/>;
}
