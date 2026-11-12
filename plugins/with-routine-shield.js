const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const plist = require('@expo/plist').default;
const {withXcodeProject} = require('@expo/config-plugins');

const DEFINITIONS = [
  {name: 'shieldconfiguration', source: 'ShieldConfiguration.swift', principal: 'RoutineShieldConfiguration', point: 'com.apple.ManagedSettingsUI.shield-configuration-service', frameworks: ['ManagedSettings', 'ManagedSettingsUI', 'UIKit', 'UserNotifications']},
  {name: 'shieldaction', source: 'ShieldAction.swift', principal: 'RoutineShieldAction', point: 'com.apple.ManagedSettings.shield-action-service', frameworks: ['ManagedSettings', 'UserNotifications']},
];
const clean = value => String(value ?? '').replace(/^"|"$/g, '');
const quote = value => JSON.stringify(String(value));
const entries = section => Object.entries(section ?? {}).filter(([id]) => !id.endsWith('_comment'));
function assertSdkVersion(version) {
  const match = /^(\d+)\.(\d+)(?:\.\d+)?$/.exec(String(version).trim());
  if (!match || Number(match[1]) < 26 || (Number(match[1]) === 26 && Number(match[2]) < 5)) {
    throw new Error('BL-35 direct open requires iOS SDK 26.5+ (Xcode 26.5+). Current EAS Xcode 26.0 cannot compile this enum. Do not upgrade SDK/image without root approval.');
  }
}
function verifyLocalSdk(projectRoot, {platform = process.platform, exec = cp.execFileSync} = {}) {
  if (platform !== 'darwin') return false; // Windows can inspect/materialize, never verifies native compile.
  assertSdkVersion(exec('/usr/bin/xcrun', ['--sdk', 'iphoneos', '--show-sdk-version'], {encoding: 'utf8'}).trim());
  const sdk = exec('/usr/bin/xcrun', ['--sdk', 'iphoneos', '--show-sdk-path'], {encoding: 'utf8'}).trim();
  try { exec('/usr/bin/xcrun', ['swiftc', '-typecheck', '-sdk', sdk, '-target', 'arm64-apple-ios17.4', path.join(projectRoot, 'native/shield/ShieldSDKProbe.swift')], {stdio: 'pipe'}); }
  catch (error) { throw new Error(`BL-35 openParentalControlsApp SDK symbol typecheck failed. ${error.stderr?.toString() ?? error.message}`); }
  return true;
}
function configureEas(config, options) {
  config.extra ??= {}; config.extra.eas ??= {}; config.extra.eas.build ??= {};
  config.extra.eas.build.experimental ??= {}; config.extra.eas.build.experimental.ios ??= {};
  const ios = config.extra.eas.build.experimental.ios;
  ios.appExtensions ??= [];
  for (const def of DEFINITIONS) {
    const bundleIdentifier = `${options.bundleIdentifier}.${def.name}`;
    const matching = ios.appExtensions.filter(item => item.targetName === def.name);
    if (matching.length > 1 || ios.appExtensions.some(item => item.bundleIdentifier === bundleIdentifier && item.targetName !== def.name)) throw new Error(`BL-35 EAS target conflict: ${def.name}`);
    const entry = matching[0];
    if (entry && entry.bundleIdentifier !== bundleIdentifier) throw new Error(`BL-35 EAS target conflict: ${def.name}`);
    const entitlements = {'com.apple.developer.family-controls': true, 'com.apple.security.application-groups': [options.appGroup]};
    if (entry) entry.entitlements = entitlements;
    else ios.appExtensions.push({targetName: def.name, bundleIdentifier, entitlements});
  }
  return config;
}
function materialize(projectRoot, iosRoot, options) {
  const result = [];
  for (const def of DEFINITIONS) {
    const folder = path.join(iosRoot, 'BL35Shield', def.name); fs.mkdirSync(folder, {recursive: true});
    for (const source of [def.source, 'ShieldContext.swift']) {
      const text = fs.readFileSync(path.join(projectRoot, 'native/shield', source), 'utf8').replaceAll('__APP_GROUP__', options.appGroup);
      fs.writeFileSync(path.join(folder, source), text); result.push(`${def.name}/${source}`);
    }
    const info = {CFBundleDisplayName: '루틴 친구들', CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)', CFBundleExecutable: '$(EXECUTABLE_NAME)', CFBundleName: '$(PRODUCT_NAME)', CFBundlePackageType: 'XPC!', CFBundleShortVersionString: '$(MARKETING_VERSION)', CFBundleVersion: '$(CURRENT_PROJECT_VERSION)', NSExtension: {NSExtensionPointIdentifier: def.point, NSExtensionPrincipalClass: `$(PRODUCT_MODULE_NAME).${def.principal}`}};
    fs.writeFileSync(path.join(folder, 'Info.plist'), plist.build(info));
    fs.writeFileSync(path.join(folder, `${def.name}.entitlements`), plist.build({'com.apple.developer.family-controls': true, 'com.apple.security.application-groups': [options.appGroup]}));
    if (def.name === 'shieldconfiguration') fs.copyFileSync(path.join(projectRoot, 'assets/icon.png'), path.join(folder, 'ShieldLogo.png'));
  }
  return result;
}
function configureProject(project, options) {
  const objects = project.hash.project.objects;
  const main = project.getTarget('com.apple.product-type.application');
  if (!main) throw new Error('BL-35 needs an application target');
  if (main.uuid !== project.getFirstTarget().uuid) throw new Error('BL-35 requires the application as the first Xcode target; refusing to embed into another target');
  const mainConfigs = objects.XCConfigurationList[main.target.buildConfigurationList].buildConfigurations;
  const mainSettings = objects.XCBuildConfiguration[mainConfigs[0].value].buildSettings;
  for (const def of DEFINITIONS) {
    const bundle = `${options.bundleIdentifier}.${def.name}`;
    const found = entries(objects.PBXNativeTarget).filter(([, t]) => clean(t.name) === def.name);
    if (found.length > 1) throw new Error(`BL-35 duplicate target: ${def.name}`);
    let target;
    if (found.length) {
      const [uuid, pbxNativeTarget] = found[0]; target = {uuid, pbxNativeTarget};
      if (clean(pbxNativeTarget.productType) !== 'com.apple.product-type.app-extension') throw new Error(`BL-35 target type conflict: ${def.name}`);
      const configs = objects.XCConfigurationList[pbxNativeTarget.buildConfigurationList].buildConfigurations;
      if (configs.some(c => clean(objects.XCBuildConfiguration[c.value].buildSettings.PRODUCT_BUNDLE_IDENTIFIER) !== bundle)) throw new Error(`BL-35 bundle conflict: ${def.name}`);
    } else target = project.addTarget(def.name, 'app_extension', `BL35Shield/${def.name}`, bundle);
    const uuid = target.uuid, native = target.pbxNativeTarget;
    const folder = `BL35Shield/${def.name}`;
    const configs = objects.XCConfigurationList[native.buildConfigurationList].buildConfigurations;
    for (const config of configs) Object.assign(objects.XCBuildConfiguration[config.value].buildSettings, {
      PRODUCT_BUNDLE_IDENTIFIER: quote(bundle), PRODUCT_MODULE_NAME: def.name,
      INFOPLIST_FILE: quote(`${folder}/Info.plist`), CODE_SIGN_ENTITLEMENTS: quote(`${folder}/${def.name}.entitlements`),
      IPHONEOS_DEPLOYMENT_TARGET: '17.4', SWIFT_VERSION: '5.0', SDKROOT: 'iphoneos', TARGETED_DEVICE_FAMILY: '"1,2"',
      APPLICATION_EXTENSION_API_ONLY: 'YES', SKIP_INSTALL: 'YES', GENERATE_INFOPLIST_FILE: 'NO', CODE_SIGN_STYLE: 'Automatic',
      MARKETING_VERSION: mainSettings.MARKETING_VERSION ?? quote(options.version), CURRENT_PROJECT_VERSION: mainSettings.CURRENT_PROJECT_VERSION ?? quote(options.buildNumber),
      ...(options.teamId ? {DEVELOPMENT_TEAM: options.teamId} : {}),
    });
    const phase = (type, name, files, options) => {
      let ref = native.buildPhases.find(p => p.comment === name);
      if (!ref) { const added = project.addBuildPhase(files, type, name, uuid, options); ref = {value: added.uuid, comment: name}; }
      return objects[type][ref.value];
    };
    // Framework references may already exist for a different target. Never use addFramework's
    // global hasFile shortcut: each extension needs its own build-file membership.
    const addMember = (buildPhase, filePath, type, sdk = false) => {
      let ref = entries(objects.PBXFileReference).find(([, file]) => clean(file.path) === filePath)?.[0];
      const basename = path.posix.basename(filePath);
      if (!ref) {
        ref = project.generateUuid(); objects.PBXFileReference[ref] = {isa: 'PBXFileReference', lastKnownFileType: type, name: quote(basename), path: quote(filePath), sourceTree: sdk ? 'SDKROOT' : 'SOURCE_ROOT'};
        objects.PBXFileReference[`${ref}_comment`] = basename;
      }
      if (buildPhase.files.some(item => objects.PBXBuildFile[item.value]?.fileRef === ref)) return;
      const id = project.generateUuid(); objects.PBXBuildFile[id] = {isa: 'PBXBuildFile', fileRef: ref, fileRef_comment: basename};
      objects.PBXBuildFile[`${id}_comment`] = basename; buildPhase.files.push({value: id, comment: basename});
    };
    const sourcePhase = phase('PBXSourcesBuildPhase', 'Sources', []);
    for (const file of [def.source, 'ShieldContext.swift']) addMember(sourcePhase, `${folder}/${file}`, 'sourcecode.swift');
    const resources = phase('PBXResourcesBuildPhase', 'Resources', []);
    if (def.name === 'shieldconfiguration') addMember(resources, `${folder}/ShieldLogo.png`, 'image.png');
    const frameworks = phase('PBXFrameworksBuildPhase', 'Frameworks', []);
    for (const framework of def.frameworks) {
      addMember(frameworks, `System/Library/Frameworks/${framework}.framework`, 'wrapper.framework', true);
    }
    const attributes = project.getFirstProject().firstProject.attributes ??= {};
    attributes.TargetAttributes ??= {};
    attributes.TargetAttributes[uuid] = {ProvisioningStyle: 'Automatic', ...(options.teamId ? {DevelopmentTeam: options.teamId} : {}), SystemCapabilities: {'com.apple.FamilyControls': {enabled: 1}, 'com.apple.ApplicationGroups.iOS': {enabled: 1}}};
    const script = 'sdk=$(/usr/bin/xcrun --sdk "$SDKROOT" --show-sdk-version)\nif ! /usr/bin/awk -v v="$sdk" \'BEGIN {split(v,a,"."); exit !(a[1]>26 || (a[1]==26 && a[2]>=5))}\'; then\n  echo "error: BL-35 requires iOS SDK 26.5+. Current Xcode 26.0 cannot compile openParentalControlsApp; root must approve toolchain selection." >&2\n  exit 1\nfi';
    const guard = phase('PBXShellScriptBuildPhase', 'Verify Shield SDK', [], {shellPath: '/bin/sh', shellScript: script}); guard.alwaysOutOfDate = 1;
    const guardRef = native.buildPhases.find(p => p.comment === 'Verify Shield SDK');
    if (native.buildPhases[0] !== guardRef) native.buildPhases = [guardRef, ...native.buildPhases.filter(p => p !== guardRef)];
    // Attach source references with explicit SOURCE_ROOT paths; never depend on a plugin-private group cwd.
    for (const [id, file] of entries(objects.PBXFileReference)) if (clean(file.path).startsWith(`${folder}/`)) {
      file.sourceTree = 'SOURCE_ROOT';
      const group = objects.PBXGroup[project.getFirstProject().firstProject.mainGroup];
      if (!group.children.some(child => child.value === id)) group.children.push({value: id, comment: path.posix.basename(clean(file.path))});
    }
  }
  return project;
}
function withRoutineShield(config) {
  const bundleIdentifier = config.ios?.bundleIdentifier;
  const appGroup = config.ios?.entitlements?.['com.apple.security.application-groups']?.[0];
  if (!bundleIdentifier || !/^[A-Za-z0-9.-]+$/.test(bundleIdentifier) || typeof appGroup !== 'string' || !/^group\.[A-Za-z0-9.-]+$/.test(appGroup)) throw new Error('BL-35 needs the existing app Bundle ID and App Group');
  const options = {bundleIdentifier, appGroup, teamId: config.ios?.appleTeamId, version: config.version ?? '1.0.0', buildNumber: config.ios?.buildNumber ?? '1'};
  configureEas(config, options);
  return withXcodeProject(config, mod => {
    verifyLocalSdk(mod.modRequest.projectRoot);
    materialize(mod.modRequest.projectRoot, mod.modRequest.platformProjectRoot, options);
    configureProject(mod.modResults, options);
    return mod;
  });
}
module.exports = withRoutineShield;
Object.assign(module.exports, {configureProject, configureEas, materialize, assertSdkVersion, verifyLocalSdk});
