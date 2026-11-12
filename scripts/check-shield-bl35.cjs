// Small, single-process checks. No Expo startup, native build, account or network.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const xcode=require('xcode');
const root=path.resolve(__dirname,'..');
const plugin=require('../plugins/with-routine-shield');
function fixture(){
 const p=xcode.project('fixture.pbxproj');
 p.hash={project:{archiveVersion:1,objectVersion:54,rootObject:'A00000000000000000000001',objects:{
  PBXProject:{A00000000000000000000001:{isa:'PBXProject',mainGroup:'A00000000000000000000002',targets:[{value:'A00000000000000000000004',comment:'Routine'}],attributes:{},buildConfigurationList:'A00000000000000000000005'}},
  PBXGroup:{A00000000000000000000002:{isa:'PBXGroup',children:[{value:'A00000000000000000000003',comment:'Products'}],sourceTree:'"<group>"'},A00000000000000000000003:{isa:'PBXGroup',name:'Products',children:[],sourceTree:'"<group>"'}},
  PBXNativeTarget:{A00000000000000000000004:{isa:'PBXNativeTarget',name:'Routine',productName:'Routine',productType:'"com.apple.product-type.application"',buildConfigurationList:'A00000000000000000000005',buildPhases:[],dependencies:[]}},
  XCConfigurationList:{A00000000000000000000005:{isa:'XCConfigurationList',buildConfigurations:[{value:'A00000000000000000000006',comment:'Debug'},{value:'A00000000000000000000007',comment:'Release'}]}},
  XCBuildConfiguration:{A00000000000000000000006:{isa:'XCBuildConfiguration',name:'Debug',buildSettings:{MARKETING_VERSION:'1.2.3',CURRENT_PROJECT_VERSION:'60'}},A00000000000000000000007:{isa:'XCBuildConfiguration',name:'Release',buildSettings:{MARKETING_VERSION:'1.2.3',CURRENT_PROJECT_VERSION:'60'}}},
  PBXFileReference:{},PBXBuildFile:{},PBXSourcesBuildPhase:{},PBXResourcesBuildPhase:{},PBXFrameworksBuildPhase:{},PBXCopyFilesBuildPhase:{},PBXContainerItemProxy:{},PBXTargetDependency:{}
 }}};
 return p;
}
let checks=0;function check(name,fn){fn();checks++;console.log('PASS '+name)}
const options={bundleIdentifier:'com.example.routine',appGroup:'group.com.example.routine',teamId:'EXAMPLE',version:'1.2.3',buildNumber:'60'};
check('SDK gate rejects old/malformed SDK, accepts exact 26.5+',()=>{
 for(const version of ['26.0','26.4','18.6','','garbage'])assert.throws(()=>plugin.assertSdkVersion(version),/26\.5/);
 for(const version of ['26.5','26.6','27.0'])assert.doesNotThrow(()=>plugin.assertSdkVersion(version));
});
check('Mac gate stops before generation for old SDK and missing enum, probes the selected SDK explicitly',()=>{
 const calls=[];const exec=(_bin,args)=>{calls.push(args);if(args.includes('--show-sdk-version'))return '26.5';if(args.includes('--show-sdk-path'))return '/FixtureSDK';return ''};
 assert.equal(plugin.verifyLocalSdk(root,{platform:'darwin',exec}),true);assert.equal(calls.length,3);
 assert.deepEqual(calls[2].slice(0,6),['swiftc','-typecheck','-sdk','/FixtureSDK','-target','arm64-apple-ios17.4']);
 assert.throws(()=>plugin.verifyLocalSdk(root,{platform:'darwin',exec:()=> '26.0'}),/26\.5/);
 assert.throws(()=>plugin.verifyLocalSdk(root,{platform:'darwin',exec:(_bin,args)=>{if(args[0]==='swiftc')throw Error('no such enum case');return args.includes('--show-sdk-version')?'26.5':'/FixtureSDK'}}),/symbol typecheck failed/);
 assert.equal(plugin.verifyLocalSdk(root,{platform:'win32',exec:()=>{throw Error('must not call xcrun')}}),false);
});
check('Xcode application/extensions, dependency/embed and phases survive serialization and repeated application',()=>{
 const p=fixture();const old=p.addTarget('widget','app_extension','widget','com.example.routine.widget');
 const monitor=p.addTarget('screentime','app_extension','screentime','com.example.routine.screentime');
 const oldTarget=JSON.stringify(old.pbxNativeTarget),oldMonitor=JSON.stringify(monitor.pbxNativeTarget);plugin.configureProject(p,options);
 const once=p.writeSync();plugin.configureProject(p,options);assert.equal(p.writeSync(),once);
 assert.equal(JSON.stringify(old.pbxNativeTarget),oldTarget);
 assert.equal(JSON.stringify(monitor.pbxNativeTarget),oldMonitor);
 const targets=Object.entries(p.pbxNativeTargetSection()).filter(([id])=>!id.endsWith('_comment'));
 assert.equal(targets.length,5);
 for(const name of ['shieldconfiguration','shieldaction']){
  const [id,t]=targets.find(([,t])=>String(t.name).replaceAll('"','')===name);
  assert.equal(t.productType,'"com.apple.product-type.app-extension"');
  const configs=p.pbxXCConfigurationList()[t.buildConfigurationList].buildConfigurations;
  for(const c of configs){const s=p.pbxXCBuildConfigurationSection()[c.value].buildSettings;assert.equal(s.APPLICATION_EXTENSION_API_ONLY,'YES');assert.equal(s.IPHONEOS_DEPLOYMENT_TARGET,'17.4');assert(s.CODE_SIGN_ENTITLEMENTS.includes(name));assert.equal(s.MARKETING_VERSION,'1.2.3');assert.equal(s.CURRENT_PROJECT_VERSION,'60')}
  assert(t.buildPhases.some(b=>b.comment==='Sources'));assert(t.buildPhases.some(b=>b.comment==='Verify Shield SDK'));
  const fw=t.buildPhases.find(b=>b.comment==='Frameworks');const linked=p.hash.project.objects.PBXFrameworksBuildPhase[fw.value].files.map(f=>String(p.pbxFileReferenceSection()[p.pbxBuildFileSection()[f.value].fileRef].path));
  assert(linked.some(f=>f.includes('ManagedSettings.framework')),'each extension links ManagedSettings even when the other already linked it');
  assert(p.getFirstTarget().firstTarget.dependencies.some(d=>p.hash.project.objects.PBXTargetDependency[d.value].target===id));
  const embeds=Object.values(p.hash.project.objects.PBXCopyFilesBuildPhase).filter(v=>v&&v.isa==='PBXCopyFilesBuildPhase');
  assert(embeds.some(b=>b.dstSubfolderSpec===13&&b.files.some(f=>p.pbxBuildFileSection()[f.value].fileRef===t.productReference)));
 }
 const roundTrip=xcode.project('fixture.pbxproj');roundTrip.hash=require('xcode/lib/parser/pbxproj').parse(once);assert.equal(Object.keys(roundTrip.pbxNativeTargetSection()).filter(k=>!k.endsWith('_comment')).length,5);
 const beta=require('@bacons/xcode/json');const betaText=beta.build(beta.parse(once));
 const afterBeta=xcode.project('fixture.pbxproj');afterBeta.hash=require('xcode/lib/parser/pbxproj').parse(betaText);plugin.configureProject(afterBeta,options);
 assert.equal(Object.keys(afterBeta.pbxNativeTargetSection()).filter(k=>!k.endsWith('_comment')).length,5);
});
check('EAS entries preserve existing targets and reject conflicting ownership',()=>{
 const config={ios:{bundleIdentifier:options.bundleIdentifier},extra:{eas:{build:{experimental:{ios:{appExtensions:[{targetName:'widget',bundleIdentifier:'com.example.routine.widget'}]}}}}}};
 plugin.configureEas(config,options);const once=JSON.stringify(config);plugin.configureEas(config,options);assert.equal(JSON.stringify(config),once);
 assert.equal(config.extra.eas.build.experimental.ios.appExtensions.length,3);
 assert.throws(()=>plugin.configureEas(config,{...options,bundleIdentifier:'com.other.app'}),/conflict/);
});
check('Xcode target name with a different Bundle ID is rejected instead of hijacked',()=>{
 const p=fixture();p.addTarget('shieldconfiguration','app_extension','shieldconfiguration','com.example.someone-else');
 assert.throws(()=>plugin.configureProject(p,options),/bundle conflict/);
});
check('SDK54 and existing profiles are preserved; BL35 explicitly pins the approved 26.6 toolchain',()=>{
 const app=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8')).expo;
 const eas=JSON.parse(fs.readFileSync(path.join(root,'eas.json'),'utf8'));
 assert.equal(eas.build['shield-bl35'].ios.image,'macos-tahoe-26.5-xcode-26.6');assert.equal(eas.build['shield-bl35'].extends,'production');
 assert.equal(eas.build.production.ios.image,'macos-sequoia-15.6-xcode-26.0');
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).dependencies.expo,'~54.0.35');
 assert.equal(app.extra.eas.build.experimental.ios.appExtensions.filter(t=>t.targetName==='shieldaction').length,1);
});
check('Swift extensions are read-only; all token overloads, explicit permission check and once response are present',()=>{
 const action=fs.readFileSync(path.join(root,'native/shield/ShieldAction.swift'),'utf8');
 const context=fs.readFileSync(path.join(root,'native/shield/ShieldContext.swift'),'utf8');
 const config=fs.readFileSync(path.join(root,'native/shield/ShieldConfiguration.swift'),'utf8');
 for(const token of ['ApplicationToken','ActivityCategoryToken','WebDomainToken'])assert(new RegExp('for \\w+: '+token).test(action));
 assert(action.includes('#available(iOS 26.5, *)'));assert(action.includes('.openParentalControlsApp'));
 assert(action.includes('notificationSettings'));assert(action.includes('.authorized'));assert(action.includes('alertSetting == .enabled'));
 assert(action.includes('ShieldResponseOnce'));assert(action.includes('asyncAfter'));assert(action.includes('userInfo = [:]'));
 for(const text of [action,context,config])assert(!/requestAuthorization\s*\(|startPass\s*\(|startScreenTimePass\s*\(|ManagedSettingsStore|UserDefaults[^\n]*\.set\(|\.removeObject\(|URLSession|UIApplication\.shared/.test(text));
 assert(context.includes('string(forKey: "goalWidget")'));assert(!context.includes('why'));assert(config.includes('Bundle(for:'));
 assert(context.includes('홈에서'));
 assert(context.includes('확인하고 종료'));assert(context.includes('열기 안내 받기'));
 assert(config.includes('mode == .unavailable ? nil'));assert(config.includes('.milliseconds(25)'));assert(config.includes('hand.raised.fill'));
 assert(config.includes('authorizationStatus == .authorized && settings.alertSetting == .enabled'));
 assert(config.includes('result.value() == true ? .notification : .unavailable'),'nil/timeout must fail closed, never advertise a notification');
 for(const color of ['202820','F3F5EB','596252','BCC5B8','F5F5F0','171C18','406B2A','C8EB8B','FFFFFF','17230D'])assert(config.includes('0x'+color));
});
check('materialized native resources/plists are stable and extension entitlements are minimal',()=>{
 const out=path.join(root,'.expo/shield-bl35-fixture');fs.mkdirSync(out,{recursive:true});
 plugin.materialize(root,out,options);const first=plugin.materialize(root,out,options);
 const second=plugin.materialize(root,out,options);assert.deepEqual(second,first);
 const plist=require('@expo/plist').default;
 for(const name of ['shieldconfiguration','shieldaction']){
  const folder=path.join(out,'BL35Shield',name),info=plist.parse(fs.readFileSync(path.join(folder,'Info.plist'),'utf8'));
  assert(info.NSExtension.NSExtensionPointIdentifier.endsWith(name==='shieldaction'?'ManagedSettings.shield-action-service':'ManagedSettingsUI.shield-configuration-service'));
  const ent=plist.parse(fs.readFileSync(path.join(folder,name+'.entitlements'),'utf8'));
  assert.deepEqual(Object.keys(ent).sort(),['com.apple.developer.family-controls','com.apple.security.application-groups']);
 }
 assert.deepEqual(fs.readFileSync(path.join(out,'BL35Shield/shieldconfiguration/ShieldLogo.png')),fs.readFileSync(path.join(root,'assets/icon.png')));
});
console.log('RESULT '+checks+' groups PASS; synthetic Xcode/static Swift only; native_iphone_verified=false');
