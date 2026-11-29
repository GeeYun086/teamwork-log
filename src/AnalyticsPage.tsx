import { useMemo, useState } from 'react'
import { Activity, AlertCircle, ArrowDownRight, ArrowUpRight, CalendarCheck2, CheckCircle2, ClipboardList, FileText, MessageSquareText, Users } from 'lucide-react'

type Member = { user_id:string; display_name:string }
type Task = { id:string; owner_id:string; status:string; created_at?:string; updated_at?:string; deleted_at?:string|null }
type Attendance = { user_id:string; work_date?:string; late_fee_krw?:number|null; late_minutes?:number|null; early_minutes?:number|null; checked_out_at?:string|null }
type Report = { user_id:string; work_date:string; updated_at:string }
type Request = { requester_id:string; assignee_id:string; status:string; created_at:string }
type Comment = { author_id:string; created_at:string }
type Response = { user_id:string; updated_at:string }

type Props = { members:Member[]; tasks:Task[]; attendance:Attendance[]; reports:Report[]; requests:Request[]; comments:Comment[]; responses:Response[] }
type EventRow = { userId:string; date:string; type:'업무 기록'|'출퇴근'|'퇴근 보고'|'수정 요청'|'댓글'|'공지 확인' }

const seoulDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date())
const dayKey=(value?:string|null)=>value?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(value)):(value||'')
const isoDate=(date:Date)=>date.toISOString().slice(0,10)
const shiftDate=(date:string,delta:number)=>{const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+delta);return isoDate(d)}
const mondayOf=(date:string)=>{const d=new Date(`${date}T00:00:00Z`),weekday=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-weekday);return isoDate(d)}
const shortDate=(date:string)=>date.slice(5).replace('-','/')
const percent=(n:number,d:number)=>d?Math.round(n/d*100):0

export default function AnalyticsPage({members,tasks,attendance,reports,requests,comments,responses}:Props){
 const [period,setPeriod]=useState('30')
 const today=seoulDate()
 const start=period==='all'?'2026-10-26':shiftDate(today,-(Number(period)-1))
 const inPeriod=(date:string)=>!!date&&date>=start&&date<=today
 const activeTasks=tasks.filter(task=>!task.deleted_at)
 const periodAttendance=attendance.filter(row=>inPeriod(row.work_date||''))
 const periodReports=reports.filter(row=>inPeriod(row.work_date))
 const periodRequests=requests.filter(row=>inPeriod(dayKey(row.created_at)))
 const periodComments=comments.filter(row=>inPeriod(dayKey(row.created_at)))
 const periodResponses=responses.filter(row=>inPeriod(dayKey(row.updated_at)))

 const events=useMemo(()=>{
  const rows:EventRow[]=[]
  for(const row of attendance)if(inPeriod(row.work_date||''))rows.push({userId:row.user_id,date:row.work_date||'',type:'출퇴근'})
  for(const row of reports)if(inPeriod(row.work_date))rows.push({userId:row.user_id,date:row.work_date,type:'퇴근 보고'})
  for(const row of requests)if(inPeriod(dayKey(row.created_at)))rows.push({userId:row.requester_id,date:dayKey(row.created_at),type:'수정 요청'})
  for(const row of comments)if(inPeriod(dayKey(row.created_at)))rows.push({userId:row.author_id,date:dayKey(row.created_at),type:'댓글'})
  for(const row of responses)if(inPeriod(dayKey(row.updated_at)))rows.push({userId:row.user_id,date:dayKey(row.updated_at),type:'공지 확인'})
  for(const row of activeTasks){const date=dayKey(row.updated_at||row.created_at);if(inPeriod(date))rows.push({userId:row.owner_id,date,type:'업무 기록'})}
  return rows
 },[attendance,reports,requests,comments,responses,activeTasks,start,today])

 const activeUserIds=new Set(events.map(row=>row.userId))
 const completed=activeTasks.filter(task=>task.status==='완료').length
 const taskRate=percent(completed,activeTasks.length)
 const lateRows=periodAttendance.filter(row=>(row.late_fee_krw||0)>0||(row.late_minutes||0)>10)
 const lateFees=periodAttendance.reduce((total,row)=>total+(row.late_fee_krw||0),0)
 const earlyRows=periodAttendance.filter(row=>(row.early_minutes||0)>0)
 const checkedOut=periodAttendance.filter(row=>!!row.checked_out_at).length
 const requestsByStatus=['보냄','확인함','진행 중','완료','보류'].map(status=>({status,count:periodRequests.filter(row=>row.status===status).length}))
 const maxStatus=Math.max(1,...requestsByStatus.map(row=>row.count))
 const statusRows=['예정','진행 중','대기','완료'].map(status=>({status,count:activeTasks.filter(task=>task.status===status).length}))
 const maxTaskStatus=Math.max(1,...statusRows.map(row=>row.count))

 const weekStarts=useMemo(()=>{
  const end=mondayOf(today),count=period==='7'?2:period==='30'?6:period==='90'?12:12
  return Array.from({length:count},(_,i)=>shiftDate(end,-7*(count-1-i)))
 },[period,today])
 const weekly=weekStarts.map(week=>{
  const stop=shiftDate(week,6)
  const count=(type:EventRow['type'])=>events.filter(row=>row.type===type&&row.date>=week&&row.date<=stop).length
  return {week,label:shortDate(week),attendance:count('출퇴근'),reports:count('퇴근 보고'),requests:count('수정 요청'),tasks:count('업무 기록')}
 })
 const maxWeekly=Math.max(1,...weekly.map(row=>row.attendance+row.reports+row.requests+row.tasks))

 const people=members.map(member=>{
  const ownEvents=events.filter(row=>row.userId===member.user_id)
  return {member,activity:ownEvents.length,activeDays:new Set(ownEvents.map(row=>row.date)).size,done:activeTasks.filter(task=>task.owner_id===member.user_id&&task.status==='완료').length,reports:periodReports.filter(row=>row.user_id===member.user_id).length,attendance:periodAttendance.filter(row=>row.user_id===member.user_id).length}
 }).sort((a,b)=>b.activity-a.activity||a.member.display_name.localeCompare(b.member.display_name,'ko'))

 return <div className="content analytics-content">
  <div className="page-heading analytics-heading"><div><div className="eyebrow">TEAM INSIGHTS</div><h1>팀 사용·성과 분석</h1><p>저장된 업무·보고·출퇴근 기록으로 팀 활동을 살펴봅니다.</p></div><label className="analytics-period">조회 기간<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">최근 7일</option><option value="30">최근 30일</option><option value="90">최근 90일</option><option value="all">전체 기록</option></select></label></div>
  <div className="analytics-range"><CalendarCheck2 size={15}/><span>{period==='all'?'2026-10-26부터 저장된 기록':`${start} ~ ${today}`} · 로그인·페이지 방문이 아닌 저장된 활동 기록 기준</span></div>
  <section className="analytics-kpis">
   <article className="analytics-kpi"><div className="analytics-kpi-label"><span>활동 팀원</span><Users size={17}/></div><b>{activeUserIds.size}<small> / {members.length}명</small></b><span className="analytics-kpi-foot">기간 내 기록을 남긴 팀원</span></article>
   <article className="analytics-kpi"><div className="analytics-kpi-label"><span>완료율</span><CheckCircle2 size={17}/></div><b>{taskRate}<small>%</small></b><span className="analytics-kpi-foot">현재 완료 {completed} / {activeTasks.length}개 업무</span></article>
   <article className="analytics-kpi"><div className="analytics-kpi-label"><span>퇴근 보고</span><FileText size={17}/></div><b>{periodReports.length}<small>건</small></b><span className="analytics-kpi-foot">기간 내 저장된 날짜별 보고</span></article>
   <article className="analytics-kpi"><div className="analytics-kpi-label"><span>출퇴근 인증</span><Activity size={17}/></div><b>{periodAttendance.length}<small>건</small></b><span className="analytics-kpi-foot">지각 {lateRows.length}건 · {lateFees.toLocaleString('ko-KR')}원 · 조퇴 {earlyRows.length}건 · 퇴근 {checkedOut}건</span></article>
  </section>
  <section className="analytics-grid">
   <article className="panel analytics-panel analytics-trend"><div className="analytics-panel-head"><div><h2>주간 활동 기록</h2><p>업무 카드 변경, 출퇴근, 보고서, 수정 요청 건수</p></div><span className="analytics-period-chip">주간 · 건</span></div><div className="analytics-chart-scroll"><div className="analytics-chart"><div className="analytics-axis"><span>{maxWeekly}</span><span>{Math.round(maxWeekly/2)}</span><span>0</span></div><div className="analytics-bars">{weekly.map(row=>{const sum=row.attendance+row.reports+row.requests+row.tasks;return <div className="analytics-bar-col" key={row.week}><div className="analytics-bar-stack" title={`${row.week}: 업무 ${row.tasks}, 출퇴근 ${row.attendance}, 보고 ${row.reports}, 요청 ${row.requests}`}><i className="bar-task" style={{height:`${row.tasks/maxWeekly*100}%`}}/><i className="bar-attendance" style={{height:`${row.attendance/maxWeekly*100}%`}}/><i className="bar-report" style={{height:`${row.reports/maxWeekly*100}%`}}/><i className="bar-request" style={{height:`${row.requests/maxWeekly*100}%`}}/></div><small>{row.label}</small><b>{sum||''}</b></div>})}</div></div></div><div className="analytics-legend"><span><i className="bar-task"/>업무</span><span><i className="bar-attendance"/>출퇴근</span><span><i className="bar-report"/>보고</span><span><i className="bar-request"/>요청</span></div></article>
   <article className="panel analytics-panel"><div className="analytics-panel-head"><div><h2>현재 업무 상태</h2><p>휴지통을 제외한 업무 카드</p></div><ClipboardList size={18}/></div><div className="analytics-status-list">{statusRows.map(row=><div className="analytics-status-row" key={row.status}><span>{row.status}</span><div className="analytics-status-track"><i className={`status-${row.status==='완료'?'done':row.status==='진행 중'?'doing':row.status==='대기'?'waiting':'planned'}`} style={{width:`${row.count/maxTaskStatus*100}%`}}/></div><b>{row.count}</b></div>)}</div><div className="analytics-callout"><ArrowUpRight size={15}/><span>현재 완료율은 조회기간과 무관한 전체 업무 현황입니다.</span></div></article>
   <article className="panel analytics-panel"><div className="analytics-panel-head"><div><h2>수정 요청 흐름</h2><p>선택 기간에 생성된 요청의 현재 상태</p></div><MessageSquareText size={18}/></div><div className="analytics-status-list">{requestsByStatus.map(row=><div className="analytics-status-row" key={row.status}><span>{row.status}</span><div className="analytics-status-track"><i className="status-request" style={{width:`${row.count/maxStatus*100}%`}}/></div><b>{row.count}</b></div>)}</div><div className="analytics-callout"><AlertCircle size={15}/><span>완료까지 걸린 시간은 상태 변경 이력이 없어 계산하지 않습니다. 댓글 {periodComments.length}개 · 공지 확인 {periodResponses.length}건</span></div></article>
   <article className="panel analytics-panel analytics-people"><div className="analytics-panel-head"><div><h2>팀원별 기록 활동</h2><p>{start} ~ {today} · 활동일은 기록이 하나 이상 남은 날짜</p></div><Users size={18}/></div><div className="analytics-table-wrap"><table className="analytics-table"><thead><tr><th>팀원</th><th>활동일</th><th>활동 기록</th><th>보고</th><th>출퇴근</th><th>완료 업무*</th></tr></thead><tbody>{people.map(row=><tr key={row.member.user_id}><th>{row.member.display_name}</th><td>{row.activeDays}일</td><td>{row.activity}건</td><td>{row.reports}건</td><td>{row.attendance}건</td><td>{row.done}개</td></tr>)}</tbody></table></div><small className="analytics-footnote">* 완료 업무는 기간 내 완료 이력이 아니라 현재 완료 상태인 카드 수입니다. 카드 변경은 업데이트 시각 기준이라 저장 이벤트 전체와 같지는 않습니다.</small></article>
  </section>
  <div className="analytics-honesty"><ArrowDownRight size={16}/><span><b>측정 범위 안내</b> 접속자·페이지 조회·체류 시간과 도입 전 기준 데이터는 저장하지 않아 복원할 수 없습니다. 업무 시간 절감이나 미확인 감소 같은 개선 효과는 지금부터 기준값을 기록해야 전후 비교할 수 있습니다.</span></div>
 </div>
}
