import React from 'react';

/**
 * 오류 칸막이 (BL-19·BL-21): 새 기능 화면이 그리다 실패하면 그 칸만 fallback(예전 화면)으로 바꾼다.
 * 앱 전체가 멈추지 않게 하고, 저장된 기록은 건드리지 않는다.
 */
type Props={name:string;fallback:React.ReactNode;children:React.ReactNode};
export class FeatureBoundary extends React.Component<Props,{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error:unknown){console.warn('[feature:'+this.props.name+'] 예전 화면으로 돌아갔어요',error);}
 render(){return this.state.failed?this.props.fallback:this.props.children;}
}
