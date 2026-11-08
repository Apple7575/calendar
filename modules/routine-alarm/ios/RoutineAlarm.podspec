Pod::Spec.new do |s|
  s.name = 'RoutineAlarm'
  s.version = '0.1.0'
  s.summary = 'Rest end alarm with AlarmKit on iOS 26'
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
  # AlarmKit is iOS 26+. Weak so the app still launches on 16.4-25 where the framework does not exist.
  s.weak_frameworks = 'AlarmKit'
end
