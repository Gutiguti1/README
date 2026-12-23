const $=id=>document.getElementById(id);
const broadcasts={
  terminals:{video:'_eyvo6khCV8',title:'Cruise terminals · BLC Streams',channel:'BLCStreams/streams'},
  skyline:{video:'dSQrVRnpYIk',title:'Miami skyline · Vice City Views',channel:'Volvoshine/live'}
};
const viewer=$('webcamViewer');
viewer.onclose=()=>$('webcamFrame').replaceChildren();

export function openWebcam(key){
  const broadcast=broadcasts[key],frame=document.createElement('iframe');
  frame.src=`https://www.youtube-nocookie.com/embed/${broadcast.video}?playsinline=1&autoplay=1&mute=1`;
  frame.title=broadcast.title;
  viewer.querySelector('h2').textContent=broadcast.title;
  viewer.querySelector('a').href=`https://www.youtube.com/@${broadcast.channel}`;
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen=true;
  $('webcamFrame').replaceChildren(frame);
  viewer.showModal();
}
