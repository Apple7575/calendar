import React from 'react';
import {noteFeatureError} from '../../lib/featureErrors';

/**
 * 오류 칸막이 (BL-19·BL-21·BL-25): 감싼 칸이 그리다 실패하면 그 칸만 fallback으로 바꾼다.
 * 저장(RoutineProvider)은 칸막이 바깥에 있으므로 기록·보상·저장은 그대로 돈다. 그리기 오류만 잡는다(버튼·타이머 콜백 오류는 못 잡는다).
 * fallback: 노드(예: null, 예전 화면) 또는 "다시 해 보기" 함수를 받는 함수. 주지 않으면 아무것도 그리지 않는다.
 * resetKey가 바뀌면(예: 다른 화면에 갔다 오면) 다시 그려 본다.
 */
type Fallback=React.ReactNode|((retry:()=>void)=>React.ReactNode);
type Props={name:string;fallback?:Fallback;resetKey?:unknown;children?:React.ReactNode};
export class FeatureBoundary extends React.Component<Props,{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error:unknown){noteFeatureError(this.props.name,error);}
 componentDidUpdate(prev:Props){if(this.state.failed&&prev.resetKey!==this.props.resetKey)this.setState({failed:false});}
 retry=()=>this.setState({failed:false});
 render(){
  if(!this.state.failed)return this.props.children??null;
  const f=this.props.fallback;
  return typeof f==='function'?f(this.retry):f??null;
 }
}
