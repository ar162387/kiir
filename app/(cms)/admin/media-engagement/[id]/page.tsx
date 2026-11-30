import {MediaWorkspaceEdit} from '@/components/admin/MediaWorkspace';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{type?:string;notice?:string}>}){
 const [{id},{type,notice}]=await Promise.all([params,searchParams]);
 return <MediaWorkspaceEdit section="media-engagement" id={id} type={type} notice={notice}/>;
}
