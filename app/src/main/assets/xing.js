"use strict";
(() => {
const CELL_W=384,CELL_H=256,ATLAS_W=1152,ATLAS_H=768;
const pose={hello:{label:"小杏",tiles:[0]},run:{label:"小杏跑步",tiles:[1,2,3,4]},hotpot:{label:"小杏涮火锅",tiles:[5,6,7,8]}};
function art(topic,compact=false) {
 const key=Object.prototype.hasOwnProperty.call(pose,topic)?topic:"hello";
 const p=pose[key], list=compact?[0]:p.tiles;
 return '<div class="xing-art'+(compact?' xing-compact':'')+'" data-xing-art="'+key+'" role="img" aria-label="'+(compact?"小杏":p.label)+'"><svg aria-hidden="true" viewBox="0 0 200 146" xmlns="http://www.w3.org/2000/svg">'+
 '<rect x="8" y="10" width="184" height="131" rx="30" fill="#fff0e1"/>'+
 list.map((tile,index)=>'<g class="xing-frame xing-frame-'+index+(list.length===1?' xing-still':'')+'"><svg x="10" y="13" width="180" height="120" viewBox="'+(tile%3*CELL_W+6)+' '+(Math.floor(tile/3)*CELL_H+4)+' '+(CELL_W-12)+' '+(CELL_H-8)+'" overflow="hidden"><image href="xing-atlas.png" width="'+ATLAS_W+'" height="'+ATLAS_H+'"/></svg></g>').join("")+'</svg></div>';
}
window.PxXing=Object.freeze({art});
})();
