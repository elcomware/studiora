import {expect,test} from "vitest";
import {NativeCheckpointDriver,type Port,type Words} from "./nativeCheckpointDriver";

const value=(text:string):Words=>({text,rich:`<strong>${text}</strong>`});
function backend(){
  const log:string[]=[];
  let latest=0, confirmed=false, deferred:Promise<void>|undefined, ambiguous=false;
  const port:Port={
    begin:async()=>{log.push("begin");return "session";},
    capture:async(_s,g,w)=>{
      log.push(`capture:${g}:${w.text}`);
      if(deferred)await deferred;
      latest=g;
      if(ambiguous){ambiguous=false;throw Error("transport interrupted after commit");}
    },
    list:async()=>latest?[{session:"session",generation:latest}]:[],
    discard:async(_s,g)=>{
      if(g!==latest)throw Error("stale");
      log.push(`discard:${g}`);latest=0;
    },
    finishApplied:async(_s,g)=>{
      log.push(`prove saved:${g}`);
      if(!confirmed||g!==latest)throw Error("not yet on disk");
      latest=0;
    },
  };
  return {log,port,confirm:()=>{confirmed=true;},delay:(p:Promise<void>)=>{deferred=p;},ambiguous:()=>{ambiguous=true;}};
}
test("coalesces without keeping old text and does not make concurrent writes", async()=>{
  const b=backend(),d=new NativeCheckpointDriver(b.port);
  d.edit(value("one"),0);d.edit(value("two"),800);
  await d.pump(2000);expect(b.log).toEqual([]);
  await d.prepare();
  let release!:()=>void;
  b.delay(new Promise<void>(r=>{release=r;}));
  const inFlight=d.pump(2800);
  await Promise.resolve();
  d.edit(value("three"),3000);
  await d.pump(6000);
  expect(b.log).toEqual(["begin","capture:1:two"]);
  release();await inFlight;
  await d.pump(6001);expect(b.log).toEqual(["begin","capture:1:two","capture:2:three"]);
});
test("cancel waits for a running commit and discards the exact recorded generation",async()=>{
  const b=backend(),d=new NativeCheckpointDriver(b.port);
  d.edit(value("one"),0);
  await d.prepare();
  let release!:()=>void;
  b.delay(new Promise<void>(r=>{release=r;}));b.ambiguous();
  const inFlight=d.pump(2000);await Promise.resolve();
  d.cancel(2050);d.edit(value("never append"),2060);
  await d.pump(2100);expect(b.log).toEqual(["begin","capture:1:one"]);
  release();await inFlight;
  await d.pump(2200);
  expect(b.log).toEqual(["begin","capture:1:one","discard:1"]);
  await d.pump(3000);expect(b.log[b.log.length - 1]).toBe("discard:1");
});
test("fast Apply forces a final checkpoint but clears only after primary save proof",async()=>{
  const b=backend(),d=new NativeCheckpointDriver(b.port);
  d.edit(value("final"),0);d.apply(500);
  await d.pump(500);expect(b.log).toEqual(["begin","capture:1:final","prove saved:1"]);
  await d.pump(550);expect(b.log).toHaveLength(3);
  b.confirm();await d.pump(900);
  expect(b.log).toEqual(["begin","capture:1:final","prove saved:1","prove saved:1"]);
  await d.pump(2000);expect(b.log).toHaveLength(4);
});
test("failed autosave cannot loop forever or delete a valid local copy",async()=>{
  const b=backend(),d=new NativeCheckpointDriver(b.port);
  d.edit(value("held draft"),0);d.apply(500);
  await d.pump(500);
  await d.pump(16500);
  expect(b.log).toEqual(["begin","capture:1:held draft","prove saved:1"]);
  expect(await b.port.list()).toEqual([{session:"session",generation:1}]);
});

test("cancel during initial native acquisition does not create a draft",async()=>{
  const b=backend();
  let acquired!:(s:string)=>void;
  b.port.begin=()=>new Promise<string>(r=>{acquired=r;});
  const d=new NativeCheckpointDriver(b.port);
  d.edit(value("should not be written"),0);
  const first=d.pump(2000);d.cancel(2010);
  acquired("session");await first;
  expect(b.log).toEqual(["discard:0"]);
  expect(d.settled).toBe(true);
});
