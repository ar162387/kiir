import {internshipPeriodError,internshipPeriodLabel} from '../lib/cms/internship-period.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDraft,validateContent} from '../lib/cms/content-types.ts';
import {eventInstant,eventLocal,eventPeriod,eventPeriodBounds} from '../lib/cms/event-time.ts';
import {parseYouTubeLink,videoPoster} from '../lib/cms/media-workspace.ts';
import {programIntroDocument,programIntroText,validateProgramIntro} from '../lib/cms/program-intro.ts';
import {renderDocument} from '../lib/cms/content-render.ts';

test('short stories require text or one attachment without a summary',()=>{
  const story={...emptyDraft(),title:'The story',slug:'the-story',authors:'Writer',publication_kind:'short-stories' as const};
  const asset='10000000-0000-0000-0000-000000000010';
  assert.match(validateContent(story,true)??'',/write the story/i);
  assert.equal(validateContent({...story,document_id:asset},true),null);
  assert.equal(validateContent({...story,story_image_id:asset},true),null);
  assert.equal(validateContent({...story,body:programIntroDocument(null,'Once upon a time.')},true),null);
  assert.match(validateContent({...story,document_id:asset,story_image_id:asset},true)??'',/one attachment/i);
  assert.equal(validateContent({...story,document_id:asset,ur_ready:true,title_ur:'کہانی',story_image_ur_id:asset},true),null);
});

test('legacy program copy preserves paragraph breaks and escapes markup',()=>{
  const intro=programIntroDocument(null,'One < two\r\n\r\nThree');
  validateProgramIntro(intro);
  assert.equal(programIntroText(intro),'One < two\n\nThree');
  assert.equal(renderDocument(intro),'<p>One &lt; two</p><p><br></p><p>Three</p>');
  assert.equal(programIntroText(programIntroDocument({type:'doc',content:[{type:'paragraph'}]},'old copy')),'');
});

test('event dates round-trip across a historical year boundary',()=>{
  const zone='Asia/Karachi';
  assert.equal(eventLocal(eventInstant('2019-12-31T00:00',zone),zone),'2019-12-31T00:00');
  assert.equal(eventLocal(eventInstant('2020-01-02T23:59',zone),zone),'2020-01-02T23:59');
  assert.deepEqual(eventPeriodBounds(eventPeriod('02','2020')),{start:'2020-02-01',end:'2020-02-29'});
  assert.deepEqual(eventPeriodBounds(eventPeriod(undefined,'2019')),{start:'2019-01-01',end:'2019-12-31'});
  assert.deepEqual(eventPeriod('13','-1'),{month:undefined,year:undefined});
});

test('YouTube URLs use canonical video IDs, with portrait defaults for Shorts',()=>{
  const id='dQw4w9WgXcQ';
  assert.deepEqual(parseYouTubeLink('https://www.youtube.com/shorts/'+id),{id,ratio:'portrait'});
  assert.deepEqual(parseYouTubeLink('https://youtu.be/'+id+'?t=5'),{id,ratio:'landscape'});
  assert.deepEqual(parseYouTubeLink('https://www.youtube-nocookie.com/embed/'+id),{id,ratio:'landscape'});
  assert.equal(parseYouTubeLink('https://www.youtube.com.example.org/watch?v='+id),null);
  assert.equal(parseYouTubeLink('https://www.youtube.com/watch?list=abc'),null);
  assert.match(videoPoster({id,type:'video',url:'https://res.cloudinary.com/demo/video/upload/v1/movie.mp4',name:'movie',alt:'',width:720,height:1280}),/\/so_auto\/c_limit,w_640,q_auto\/v1\/movie\.jpg$/);
});

test('internship periods support partial dates and mark start-month-only batches ongoing',()=>{
  assert.deepEqual(internshipPeriodLabel(),{dates:'',ongoing:false});
  assert.deepEqual(internshipPeriodLabel({start_month:11}),{dates:'November',ongoing:true});
  assert.deepEqual(internshipPeriodLabel({start_month:11,start_year:2025}),{dates:'November 2025',ongoing:true});
  assert.deepEqual(internshipPeriodLabel({start_year:2025,end_year:2026}),{dates:'2025–2026',ongoing:false});
  assert.deepEqual(internshipPeriodLabel({start_month:12,start_year:2025,end_month:1,end_year:2026}),{dates:'December 2025 – January 2026',ongoing:false});
  assert.equal(internshipPeriodError({start_month:12,end_month:1}),null);
  assert.match(internshipPeriodError({start_month:12,start_year:2025,end_month:1,end_year:2025})??'',/end date/);
  assert.match(internshipPeriodError({end_month:13})??'',/valid month/);
});
