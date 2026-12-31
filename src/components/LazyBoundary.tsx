import React from 'react';

export class LazyBoundary extends React.Component<React.PropsWithChildren<{onClose:()=>void}>> {
  state = {failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children;
    return <div role="alert" className="fixed inset-x-3 top-12 z-[200] mx-auto max-w-md bg-white text-slate-900 p-6 rounded-xl shadow-xl">
      This window could not load. Check your connection and refresh the page.
      <button autoFocus className="block mt-4 underline" onClick={this.props.onClose}>Close</button>
    </div>
  }
}
