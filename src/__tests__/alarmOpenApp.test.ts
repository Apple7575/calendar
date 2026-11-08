// S2-19 (decision #48, B in docs/alarmkit-open-app-button-memo.md): the rest-end alarm gets an "앱 열기" button. Swift
// cannot compile on Windows, so this checks the source keeps the shape the memo and Apple's documentation describe.
import fs from 'fs';
import path from 'path';
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');
const mod=read('modules/routine-alarm/ios/RoutineAlarmModule.swift'),pkg=read('targets/widget/_shared/AlarmIntentsPackage.swift');

test('the alarm shows a second button that runs the open intent (.custom)',()=>{
 expect(mod).toContain('let open = AlarmButton(text: "앱 열기", textColor: .white, systemImageName: "arrow.up.forward.app")');
 expect(mod).toContain('secondaryButton: open, secondaryButtonBehavior: .custom)');
 expect(mod).toContain('schedule: .fixed(date), attributes: attributes, secondaryIntent: OpenFromAlarmIntent())');
 // The stop button and the 26.0 initializer stay (26.1-only initializers are not used: EAS may build with the 26.0 SDK).
 expect(mod).toContain('title: LocalizedStringResource(stringLiteral: title), stopButton: stop,');
});
test('the intent only opens a screen: foreground, the same safe focus link, nothing else',()=>{
 const intent=mod.slice(mod.indexOf('public struct OpenFromAlarmIntent'),mod.indexOf('public struct RoutineAlarmPackage'));
 expect(intent).toContain('public struct OpenFromAlarmIntent: LiveActivityIntent {');
 expect(intent).toContain('public static let supportedModes: IntentModes = .foreground(.immediate)');
 expect(intent).toContain('public static let isDiscoverable = false');
 expect(intent).toContain('.result(opensIntent: OpenURLIntent(URL(string: "calendarapp://focus")!))');
 expect(intent).not.toMatch(/UserDefaults|AlarmManager|ScreenTime|reward/);
 expect(mod).toMatch(/@available\(iOS 26\.0, \*\)\npublic struct OpenFromAlarmIntent/);
 expect(mod).toMatch(/@available\(iOS 26\.0, \*\)\npublic struct RoutineAlarmPackage: AppIntentsPackage \{\}/);
 // All of it inside the AlarmKit guard, like the rest of the module.
 expect(mod.lastIndexOf('#endif')).toBeGreaterThan(mod.indexOf('public struct RoutineAlarmPackage'));
 expect(mod.indexOf('#if canImport(AlarmKit)\nimport AlarmKit\nimport AppIntents')).toBeGreaterThanOrEqual(0);
});
test('the app target includes the pod package; the widget (no pod) compiles it to nothing',()=>{
 expect(pkg).toContain('#if canImport(RoutineAlarm) && canImport(AlarmKit)');
 expect(pkg).toContain('static var includedPackages: [any AppIntentsPackage.Type] { [RoutineAlarmPackage.self] }');
 expect(pkg).toMatch(/@available\(iOS 26\.0, \*\)\nstruct RoutineAppIntentsPackage: AppIntentsPackage \{/);
 expect(pkg.trim().endsWith('#endif')).toBe(true);
});
test('the link it opens is one the app already accepts and only moves screens',()=>{
 const {isFocusLink}=require('../lib/focusLink');
 expect(isFocusLink('calendarapp://focus')).toBe(true);
});
