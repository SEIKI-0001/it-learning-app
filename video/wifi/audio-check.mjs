// Compare decoded 16 kHz mono s16le audio. Checks the rendered mix, not just
// the source WAV. Short windows catch a missing sentence behind audible BGM.
export function checkNarrationInMix(reference,mix,fromFrame){
 if(reference.length<3200||reference.length%2||mix.length%2||!Number.isInteger(fromFrame)||fromFrame<0)throw Error('invalid_narration_audio');
 const sampleRate=16000,offset=Math.round(fromFrame/30*sampleRate),n=reference.length/2;
 if(offset+n>mix.length/2)throw Error('truncated_narration');
 const ref=new Int16Array(n),actual=new Int16Array(mix.length/2);
 for(let i=0;i<n;i++)ref[i]=reference.readInt16LE(i*2);
 for(let i=0;i<actual.length;i++)actual[i]=mix.readInt16LE(i*2);
 let windows=0,minCorrelation=1,maxAlignmentMs=0;
 for(let start=0;start<n;start+=sampleRate){
  const end=Math.min(start+sampleRate,n);if(end-start<1600)continue;
  let referenceEnergy=0;for(let i=start;i<end;i+=4)referenceEnergy+=ref[i]*ref[i];
  if(Math.sqrt(referenceEnergy/Math.ceil((end-start)/4))/32768<.002)continue;
  let best=-1,bestLag=0;
  // Remotion's encoded mix has AAC priming (~43 ms in the verified output).
  // Bound the allowance to 60 ms; larger subtitle/voice offsets are failures.
  function score(lag){
   let dot=0,aa=0,bb=0;
   for(let i=start;i<end;i+=4){const j=offset+i+lag;if(j<0||j>=actual.length)continue;const a=ref[i],b=actual[j];dot+=a*b;aa+=a*a;bb+=b*b;}
   const value=aa&&bb?dot/Math.sqrt(aa*bb):-1;
   if(value>best){best=value;bestLag=lag;}
  }
  for(let lag=-960;lag<=960;lag+=4)score(lag);
  const coarse=bestLag;for(let lag=Math.max(-960,coarse-3);lag<=Math.min(960,coarse+3);lag++)score(lag);
  if(best<.8)throw Error(`narration_mismatch at ${start/sampleRate}s: correlation ${best.toFixed(3)}`);
  windows++;minCorrelation=Math.min(minCorrelation,best);maxAlignmentMs=Math.max(maxAlignmentMs,Math.abs(bestLag)/sampleRate*1000);
 }
 if(!windows)throw Error('silent_reference_narration');
 return {windows,minCorrelation,maxAlignmentMs};
}
