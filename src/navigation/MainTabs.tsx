import {NavGlyph} from "../features/routine/NavGlyph";
import { Ionicons } from "@expo/vector-icons";
import { BottomTabBarProps, createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { BlurView } from "expo-blur";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DashboardScreen } from "../features/routine/DashboardScreen";
import { RoutineCalendarScreen, RoutineMoreScreen } from "../features/routine/RecordScreens";
import { StudyHomeScreen } from "../features/routine/StudyScreens";
import { maybeAutoBackup } from "../lib/backup";
import { useTheme } from "../theme/ThemeContext";
import { MainTabParamList } from "./types";
import { motion, useReducedMotion } from "../features/routine/motion";
import {BoriHomeScreen} from '../features/routine/BoriHomeScreen';
import {RecordsHomeScreen} from '../features/routine/RecordsHomeScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const items: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; active: keyof typeof Ionicons.glyphMap }> = {
  Today: { label: "오늘", icon: "sunny-outline", active: "sunny" },
  Study: { label: "학습", icon: "layers-outline", active: "layers" },
  Bori: { label: "보리", icon: "leaf-outline", active: "leaf" },
  Records: { label: "기록", icon: "journal-outline", active: "journal" },
};

function FloatingTabs({state,navigation}:BottomTabBarProps){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets();
 const tones:Record<string,string>={Today:'#329E17',Study:'#009FF2',Bori:'#E99050',Records:'#7C65D9'};
 return <View style={{flexDirection:'row',paddingTop:8,paddingBottom:Math.max(insets.bottom,10),backgroundColor:c.card,borderTopWidth:1,borderColor:c.border}}>{state.routes.map((route,index)=>{const item=items[route.name],selected=state.index===index,color=selected?tones[route.name]:c.textMuted;return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} onPress={()=>{const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(!selected&&!event.defaultPrevented)navigation.navigate(route.name,route.params)}} onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})} style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',minHeight:54,gap:4,transform:[{scale:pressed?.92:1}]})}><NavGlyph kind={route.name} color={color} selected={selected}/><Text style={{fontSize:11,fontWeight:selected?'800':'600',color}}>{item.label}</Text></Pressable>})}</View>;
}

export function MainTabs() {
  const reduced = useReducedMotion();
  useEffect(() => { void maybeAutoBackup(); }, []);
  return <Tab.Navigator initialRouteName="Today" tabBar={props => <FloatingTabs {...props} />} screenOptions={{ headerShown: false,
    animation: reduced ? "none" : "fade", transitionSpec: { animation: "timing", config: { duration: 170, easing: motion.ease } } }}>
    <Tab.Screen name="Today" component={DashboardScreen} />
    <Tab.Screen name="Study" component={StudyHomeScreen} />
    <Tab.Screen name="Bori" component={BoriHomeScreen} />
    <Tab.Screen name="Records" component={RecordsHomeScreen} />
  </Tab.Navigator>;
}
