import {username} from './logic.mjs?v=3';
export function validateCapture(capture){
  if(!capture||!['main','followers','finsta'].includes(capture.role)||capture.owner!==(capture.role==='finsta'?'digitonka':'jpiyady')||capture.complete!==true||!Array.isArray(capture.names)||capture.names.length>100000||!capture.names.length)throw Error('The capture was incomplete or invalid. Keep reading the list in Instagram before sending it.');
  const names=[...new Set(capture.names.map(n=>{if(username(n)!==n)throw Error('Invalid username in browser capture.');return n}))];
  return {...capture,names,date:typeof capture.date==='string'&&!Number.isNaN(Date.parse(capture.date))?capture.date:new Date().toISOString()};
}
