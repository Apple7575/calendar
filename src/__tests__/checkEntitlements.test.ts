// CH-01: the entitlement guard that runs before prebuild in the iOS compile check.
const {checkEntitlements,plistKeys,APP_GROUP}=require('../../scripts/check-entitlements.cjs');

const today={
 app:{'com.apple.developer.family-controls':true,'com.apple.developer.healthkit':true,'com.apple.security.application-groups':[APP_GROUP,APP_GROUP],'aps-environment':'development'},
 widget:{'com.apple.security.application-groups':[APP_GROUP]},
 screentime:{'com.apple.developer.family-controls':true,'com.apple.security.application-groups':[APP_GROUP]},
};

test("today's entitlements pass",()=>expect(checkEntitlements(today)).toEqual([]));

test('the AlarmKit key fails on any target, with the reason',()=>{
 for(const t of ['app','widget','screentime']){
  const p=checkEntitlements({...today,[t]:{...today[t as keyof typeof today],'com.apple.developer.alarmkit':true}});
  expect(p).toHaveLength(1);
  expect(p[0]).toContain(`${t}: com.apple.developer.alarmkit 금지`);
  expect(p[0]).toContain('NSAlarmKitUsageDescription');
 }
});

test('a key not on the list fails: a new entitlement goes to the PM first',()=>{
 const p=checkEntitlements({...today,widget:{...today.widget,'com.apple.developer.family-controls':true}});
 expect(p).toEqual([expect.stringContaining('widget: com.apple.developer.family-controls 는 허용 목록에 없습니다')]);
});

test('a different App Group or an unknown target fails',()=>{
 expect(checkEntitlements({...today,widget:{'com.apple.security.application-groups':['group.other']}})).toHaveLength(1);
 expect(checkEntitlements({...today,clip:{}})).toEqual([expect.stringContaining('clip: 모르는 타겟')]);
});

test('reads a generated entitlements plist',()=>{
 const xml=`<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>
  <key>aps-environment</key><string>development</string>
  <key>com.apple.developer.alarmkit</key><true/>
  <key>com.apple.security.application-groups</key><array><string>${APP_GROUP}</string></array>
 </dict></plist>`;
 expect(plistKeys(xml)).toEqual({'aps-environment':'development','com.apple.developer.alarmkit':true,'com.apple.security.application-groups':[APP_GROUP]});
 expect(checkEntitlements({app:plistKeys(xml)})).toEqual([expect.stringContaining('alarmkit 금지')]);
});
