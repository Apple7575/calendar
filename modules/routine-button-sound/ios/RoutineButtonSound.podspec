Pod::Spec.new do |s|
  s.name = 'RoutineButtonSound'
  s.version = '0.1.0'
  s.summary = 'Optional quiet UI sounds using AudioToolbox'
  s.description = s.summary
  s.license = { :type => 'MIT' }
  s.author = 'Calendar'
  s.homepage = 'https://github.com/Apple7575/calendar'
  s.source = { :git => 'https://github.com/Apple7575/calendar.git' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.0'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.frameworks = 'AudioToolbox', 'UIKit'
  s.resource_bundles = { 'RoutineButtonSounds' => ['Sounds/*.wav'] }
end
