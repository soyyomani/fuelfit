import React, { useEffect, useMemo, useRef, useState } from "react";
import AuthScreen from "./AuthScreen.jsx";
import { authenticate as authenticateAccount, checkSession, endSession, loadAccountData, saveAccountData } from "./api.js";
import {
  Activity, Apple, BarChart3, CalendarDays, Check, ChevronDown,
  CircleHelp, Dumbbell, Flame, Plus, Search, Settings, Sparkles,
  Trash2, Utensils, X, Droplets, Target, Egg, Coffee, Salad, Wallet, Pencil
} from "lucide-react";

const FOOD_DB = [
  { id:"egg", name:"Whole egg", serving:"1 large", kcal:72, protein:6.3, carbs:0.4, fat:4.8, calcium:28 },
  { id:"eggwhite", name:"Egg white", serving:"1 large", kcal:17, protein:3.6, carbs:0.2, fat:0.1, calcium:2 },
  { id:"chicken", name:"Chicken breast, cooked", serving:"100 g", kcal:165, protein:31, carbs:0, fat:3.6, calcium:15 },
  { id:"chickenthigh", name:"Chicken thigh, cooked", serving:"100 g", kcal:209, protein:26, carbs:0, fat:10.9, calcium:13 },
  { id:"milk", name:"Milk", serving:"100 ml", kcal:61, protein:3.2, carbs:4.8, fat:3.3, calcium:120 },
  { id:"curd", name:"Plain curd", serving:"100 g", kcal:61, protein:3.5, carbs:4.7, fat:3.3, calcium:120, indian:true },
  { id:"paneer", name:"Paneer", serving:"100 g", kcal:265, protein:18.3, carbs:1.2, fat:20.8, calcium:208, indian:true },
  { id:"oats", name:"Oats, dry", serving:"40 g", kcal:156, protein:6.8, carbs:26.5, fat:2.8, calcium:22 },
  { id:"rice", name:"Cooked white rice", serving:"100 g", kcal:130, protein:2.7, carbs:28.2, fat:0.3, calcium:10, indian:true },
  { id:"roti", name:"Whole-wheat chapati", serving:"1 medium", kcal:110, protein:3.5, carbs:18, fat:2.5, calcium:12, indian:true },
  { id:"dal", name:"Cooked moong dal", serving:"100 g", kcal:105, protein:7, carbs:19, fat:0.4, calcium:27, indian:true },
  { id:"banana", name:"Banana", serving:"1 medium", kcal:105, protein:1.3, carbs:27, fat:0.4, calcium:6 },
  { id:"apple", name:"Apple", serving:"1 medium", kcal:95, protein:0.5, carbs:25, fat:0.3, calcium:11 },
  { id:"orange", name:"Orange", serving:"1 medium", kcal:62, protein:1.2, carbs:15.4, fat:0.2, calcium:52 },
  { id:"ragi", name:"Ragi flour, dry", serving:"30 g", kcal:101, protein:2.2, carbs:21.7, fat:0.6, calcium:111, indian:true },
  { id:"spinach", name:"Cooked spinach", serving:"100 g", kcal:23, protein:3, carbs:3.8, fat:0.3, calcium:136 },
  { id:"almond", name:"Almonds", serving:"10 g", kcal:58, protein:2.1, carbs:2.2, fat:5, calcium:27 },
  { id:"peanut", name:"Roasted peanuts", serving:"20 g", kcal:117, protein:5.2, carbs:3.3, fat:10, calcium:18 },
  { id:"oil", name:"Cooking oil", serving:"1 tsp", kcal:45, protein:0, carbs:0, fat:5, calcium:0 },
  { id:"fish", name:"Sardines with bones, cooked", serving:"100 g", kcal:208, protein:25, carbs:0, fat:11, calcium:382 },
  { id:"idli", name:"Idli", serving:"1 medium", kcal:58, protein:2, carbs:12, fat:0.4, calcium:8, indian:true },
  { id:"dosa", name:"Plain dosa", serving:"1 medium", kcal:168, protein:4, carbs:25, fat:6, calcium:14, indian:true },
  { id:"poha", name:"Vegetable poha", serving:"1 cup", kcal:250, protein:5, carbs:45, fat:6, calcium:20, indian:true },
  { id:"upma", name:"Vegetable upma", serving:"1 cup", kcal:230, protein:6, carbs:36, fat:7, calcium:25, indian:true },
  { id:"sambar", name:"Sambar", serving:"1 cup", kcal:120, protein:6, carbs:18, fat:3, calcium:45, indian:true },
  { id:"chole", name:"Chole masala", serving:"1 cup", kcal:280, protein:12, carbs:40, fat:8, calcium:80, indian:true },
  { id:"rajma", name:"Rajma curry", serving:"1 cup", kcal:225, protein:14, carbs:38, fat:2, calcium:55, indian:true },
  { id:"vegbiryani", name:"Vegetable biryani", serving:"1 cup", kcal:290, protein:6, carbs:48, fat:8, calcium:35, indian:true },
  { id:"chickenbiryani", name:"Chicken biryani", serving:"1 cup", kcal:350, protein:18, carbs:45, fat:10, calcium:45, indian:true },
  { id:"aloo-paratha", name:"Aloo paratha", serving:"1 medium", kcal:260, protein:6, carbs:39, fat:9, calcium:35, indian:true },
  { id:"dal-tadka", name:"Dal tadka", serving:"1 cup", kcal:180, protein:10, carbs:24, fat:6, calcium:40, indian:true },
  { id:"khichdi", name:"Moong dal khichdi", serving:"1 cup", kcal:210, protein:8, carbs:34, fat:5, calcium:35, indian:true },
  { id:"besan-chilla", name:"Besan chilla", serving:"2 small", kcal:220, protein:12, carbs:26, fat:8, calcium:30, indian:true },
  { id:"millet-roti", name:"Bajra roti", serving:"1 medium", kcal:220, protein:5, carbs:39, fat:5, calcium:20, indian:true },
  { id:"tofu", name:"Calcium-set tofu", serving:"100 g", kcal:144, protein:17, carbs:3, fat:9, calcium:350, indian:true }
];

const INITIAL_PROFILE = {
  name: "Your profile", weight: 73, height: 168, goal: "Muscle gain + strength",
  calories: 2400, protein: 130, carbs: 280, fat: 75, calcium: 1000,
  diet: "No restrictions", avoidIngredients: ""
};

const SUGGESTIONS = {
  Breakfast: [
    { title:"Eggs, oats & banana", desc:"A balanced post-workout breakfast", foods:[["egg",3],["oats",1],["milk",2.5],["banana",1]], time:"12 min", tag:"Post-workout" },
    { title:"Ragi dosa, eggs & curd", desc:"Calcium-friendly South Indian option", foods:[["ragi",2],["egg",3],["curd",1.5]], time:"18 min", tag:"Bone support" },
    { title:"Paneer bhurji & chapati", desc:"A filling protein-rich breakfast", foods:[["paneer",1],["roti",2],["milk",2]], time:"15 min", tag:"High protein" },
    { title:"Idli, sambar & eggs", desc:"A South Indian breakfast with a protein boost", foods:[["idli",3],["sambar",1],["egg",2]], time:"15 min", tag:"South Indian" },
    { title:"Vegetable poha & curd", desc:"A light, familiar breakfast with a side of curd", foods:[["poha",1],["curd",1]], time:"15 min", tag:"Vegetarian" },
    { title:"Besan chilla & curd", desc:"Savory gram-flour pancakes with a protein-rich side", foods:[["besan-chilla",1],["curd",1]], time:"20 min", tag:"High protein" }
  ],
  Lunch: [
    { title:"Chicken rice bowl", desc:"Easy to prep and carry to office", foods:[["chicken",1.5],["rice",2],["spinach",1],["curd",1]], time:"25 min", tag:"Meal prep" },
    { title:"Egg curry, rice & curd", desc:"Affordable everyday lunch", foods:[["egg",3],["rice",2],["curd",1.5],["spinach",1]], time:"20 min", tag:"Budget friendly" },
    { title:"Chicken chapati box", desc:"Protein with steady energy", foods:[["chicken",1.3],["roti",2],["spinach",1],["curd",1]], time:"25 min", tag:"Office-ready" },
    { title:"Rajma rice bowl", desc:"A comforting vegetarian protein-and-grain meal", foods:[["rajma",1],["rice",1.5],["curd",1]], time:"25 min", tag:"Vegetarian" },
    { title:"Chole, chapati & spinach", desc:"A hearty chickpea lunch with greens", foods:[["chole",1],["roti",2],["spinach",1]], time:"25 min", tag:"Fibre-rich" },
    { title:"Chicken biryani & curd", desc:"A simple serving guide for a classic meal", foods:[["chickenbiryani",1.5],["curd",1]], time:"30 min", tag:"Classic" }
  ],
  Dinner: [
    { title:"Egg bhurji, dal & chapati", desc:"A quick dinner after work", foods:[["egg",3],["dal",1],["roti",2],["spinach",1]], time:"18 min", tag:"Quick cook" },
    { title:"Paneer & vegetable roti", desc:"A meat-free dinner option", foods:[["paneer",1],["roti",2],["spinach",1]], time:"15 min", tag:"Vegetarian" },
    { title:"Chicken stir-fry rice", desc:"Simple one-pan dinner", foods:[["chicken",1.2],["rice",1.5],["spinach",1]], time:"18 min", tag:"High protein" },
    { title:"Moong dal khichdi & curd", desc:"A gentle one-pot meal with a cooling side", foods:[["khichdi",1.5],["curd",1]], time:"25 min", tag:"One pot" },
    { title:"Dosa, sambar & paneer", desc:"A South Indian-inspired meal with extra protein", foods:[["dosa",1],["sambar",1],["paneer",0.75]], time:"25 min", tag:"South Indian" },
    { title:"Bajra roti, dal & spinach", desc:"A hearty millet-and-lentil dinner", foods:[["millet-roti",2],["dal-tadka",1],["spinach",1]], time:"25 min", tag:"Fibre-rich" }
  ]
};

const todayKey = () => new Date().toISOString().slice(0,10);
const dateLabel = (key) => new Date(key+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});
const formatRupees = (amount) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(amount||0);
const PAYMENT_METHODS = ["Google Pay","PhonePe","iMobile Pay","Paytm","Cash","Card","Bank transfer","Other"];
const emptyDay = () => ({ meals: [], water: 0, workout: false, notes: "" });
const MEAT_OR_FISH_IDS = new Set(["chicken","chickenthigh","fish","chickenbiryani"]);
const EGG_IDS = new Set(["egg","eggwhite"]);
const ANIMAL_PRODUCT_IDS = new Set([...MEAT_OR_FISH_IDS,...EGG_IDS,"milk","curd","paneer"]);
const AVOID_GROUPS = {
  dairy: ["milk","curd","paneer"],
  milk: ["milk","curd","paneer"],
  nuts: ["almond","peanut"],
  "tree nuts": ["almond"],
  peanut: ["peanut"],
  peanuts: ["peanut"],
  soy: ["tofu"],
  soya: ["tofu"],
  egg: ["egg","eggwhite"],
  eggs: ["egg","eggwhite"],
  fish: ["fish"],
  seafood: ["fish"],
  chicken: ["chicken","chickenthigh","chickenbiryani"],
  poultry: ["chicken","chickenthigh","chickenbiryani"],
  wheat: ["roti","aloo-paratha"],
  gluten: ["roti","aloo-paratha"]
};
const mealIngredients = (suggestion) => suggestion.foods.map(([id]) => FOOD_DB.find(food => food.id === id));
const mealMacros = (suggestion) => suggestion.foods.reduce((totals,[id,quantity]) => {
  const food = FOOD_DB.find(item => item.id === id);
  return { kcal:totals.kcal + food.kcal*quantity, protein:totals.protein + food.protein*quantity };
}, {kcal:0,protein:0});
const matchesDiet = (suggestion, diet) => {
  const ids = suggestion.foods.map(([id]) => id);
  if(diet==="Vegetarian") return !ids.some(id=>MEAT_OR_FISH_IDS.has(id)||EGG_IDS.has(id));
  if(diet==="Eggetarian") return !ids.some(id=>MEAT_OR_FISH_IDS.has(id));
  if(diet==="Vegan") return !ids.some(id=>ANIMAL_PRODUCT_IDS.has(id));
  return true;
};
const matchesAvoidList = (suggestion, avoidIngredients) => {
  const avoided = avoidIngredients.split(",").map(value=>value.trim().toLowerCase()).filter(Boolean);
  const ingredients = mealIngredients(suggestion).filter(Boolean);
  return !avoided.some(term=>{
    const ids = AVOID_GROUPS[term] || [];
    return ingredients.some(food=>ids.includes(food.id)||food.name.toLowerCase().includes(term));
  });
};
const plannedGroupFor = (meals, mealName) => [...meals].reverse().find(entry=>entry.meal===mealName&&entry.groupId);
const readStore = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const round = (n) => Math.round((n + Number.EPSILON) * 10) / 10;
const sum = (items, key) => round(items.reduce((a,b)=>a + (Number(b[key]) || 0),0));

function App() {
  const [authStatus,setAuthStatus] = useState("checking");
  const [authUser,setAuthUser] = useState(null);
  const [authError,setAuthError] = useState("");
  const [authCheck,setAuthCheck] = useState(0);
  const [dataReady,setDataReady] = useState(false);
  const [syncStatus,setSyncStatus] = useState("saved");
  const [syncError,setSyncError] = useState("");
  const [syncRetry,setSyncRetry] = useState(0);
  const [profile,setProfile] = useState(()=>({...INITIAL_PROFILE,...(readStore("fuelfit-profile",{})||{})}));
  const [logs,setLogs] = useState(()=>readStore("fuelfit-logs",{}));
  const [expenses,setExpenses] = useState(()=>{const saved=readStore("fuelfit-expenses",[]);return Array.isArray(saved)?saved:[];});
  const [date,setDate] = useState(todayKey());
  const [tab,setTab] = useState("Overview");
  const [expenseMonth,setExpenseMonth] = useState(()=>todayKey().slice(0,7));
  const [expenseDate,setExpenseDate] = useState(todayKey());
  const [expenseTitle,setExpenseTitle] = useState("");
  const [expenseAmount,setExpenseAmount] = useState("");
  const [expenseMethod,setExpenseMethod] = useState("Google Pay");
  const [expenseNote,setExpenseNote] = useState("");
  const [editingExpenseId,setEditingExpenseId] = useState(null);
  const [expenseError,setExpenseError] = useState("");
  const expenseTitleRef=useRef(null);
  const [showAdd,setShowAdd] = useState(false);
  const [showProfile,setShowProfile] = useState(false);
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("All");
  const [selectedFood,setSelectedFood] = useState(FOOD_DB[0]);
  const [quantity,setQuantity] = useState("1");
  const [meal,setMeal] = useState("Breakfast");
  const [customName,setCustomName] = useState("");
  const [customKcal,setCustomKcal] = useState("");
  const [customProtein,setCustomProtein] = useState("");
  const [customCarbs,setCustomCarbs] = useState("");
  const [customFat,setCustomFat] = useState("");
  const [customCalcium,setCustomCalcium] = useState("");
  const [toast,setToast] = useState("");

  useEffect(()=>{
    let active=true;
    const restoreSession=async()=>{
      setAuthStatus("checking");
      setAuthError("");
      try {
        const session=await checkSession();
        const accountData=await loadAccountData();
        if(!active)return;
        setProfile({...INITIAL_PROFILE,...(accountData.profile||{})});
        setLogs(accountData.logs||{});
        setExpenses(Array.isArray(accountData.expenses)?accountData.expenses:[]);
        setAuthUser(session.user);
        setDataReady(true);
        setAuthStatus("signed-in");
      } catch(error) {
        if(!active)return;
        if(error.status===401) {
          setAuthStatus("signed-out");
        } else {
          setAuthError(error.message);
          setAuthStatus("unavailable");
        }
      }
    };
    restoreSession();
    return ()=>{active=false;};
  },[authCheck]);

  useEffect(()=>localStorage.setItem("fuelfit-profile",JSON.stringify(profile)),[profile]);
  useEffect(()=>localStorage.setItem("fuelfit-logs",JSON.stringify(logs)),[logs]);
  useEffect(()=>localStorage.setItem("fuelfit-expenses",JSON.stringify(expenses)),[expenses]);
  useEffect(()=>{
    if(authStatus!=="signed-in"||!dataReady)return;
    setSyncStatus("saving");
    const timeout=window.setTimeout(()=>{
      saveAccountData({profile,logs,expenses}).then(()=>{
        setSyncStatus("saved");
        setSyncError("");
      }).catch(error=>{
        setSyncStatus("error");
        setSyncError(error.message);
      });
    },500);
    return ()=>window.clearTimeout(timeout);
  },[authStatus,dataReady,profile,logs,expenses,syncRetry]);

  const handleAuthenticate=async(action,username,password)=>{
    const session=await authenticateAccount(action,username,password);
    if(action==="register") {
      const migratedProfile={...profile,name:profile.name==="Your profile"?username:profile.name};
      setProfile(migratedProfile);
      setAuthUser(session.user);
      setAuthStatus("signed-in");
      setDataReady(false);
      try {
        await saveAccountData({profile:migratedProfile,logs,expenses});
        setSyncStatus("saved");
        setSyncError("");
      } catch(error) {
        setSyncStatus("error");
        setSyncError(`Account created; cloud save failed: ${error.message}`);
      }
      setDataReady(true);
      return;
    }

    const accountData=await loadAccountData();
    setProfile({...INITIAL_PROFILE,...(accountData.profile||{})});
    setLogs(accountData.logs||{});
    setExpenses(Array.isArray(accountData.expenses)?accountData.expenses:[]);
    setAuthUser(session.user);
    setDataReady(true);
    setSyncStatus("saved");
    setAuthStatus("signed-in");
  };

  const handleSignOut=async()=>{
    setSyncStatus("saving");
    try {
      await saveAccountData({profile,logs,expenses});
      await endSession();
      localStorage.removeItem("fuelfit-profile");
      localStorage.removeItem("fuelfit-logs");
      localStorage.removeItem("fuelfit-expenses");
      setProfile(INITIAL_PROFILE);
      setLogs({});
      setExpenses([]);
      setDataReady(false);
      setAuthUser(null);
      setAuthStatus("signed-out");
      setSyncStatus("saved");
    } catch(error) {
      setSyncStatus("error");
      setSyncError(error.message);
    }
  };

  const day = logs[date] || emptyDay();
  const totals = useMemo(()=>({
    kcal:sum(day.meals,"kcal"), protein:sum(day.meals,"protein"),
    carbs:sum(day.meals,"carbs"), fat:sum(day.meals,"fat"), calcium:sum(day.meals,"calcium")
  }),[day.meals]);
  const progress = (v,t) => Math.min(100, Math.round((v/Math.max(1,t))*100));
  const updateDay = (patch) => setLogs(prev=>({...prev,[date]:{...emptyDay(),...(prev[date]||{}),...patch}}));
  const notify = (message) => { setToast(message); window.setTimeout(()=>setToast(""),2200); };

  const addFood = (food, qty, mealName) => {
    const q = Math.max(0.1,Number(qty)||1);
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random()),
      name:food.name, meal:mealName, qty:q, serving:food.serving,
      kcal:round(food.kcal*q), protein:round(food.protein*q),
      carbs:round(food.carbs*q), fat:round(food.fat*q), calcium:round(food.calcium*q)
    };
    updateDay({meals:[...day.meals,entry]});
    setShowAdd(false); setQuery(""); setQuantity("1"); notify(`${food.name} added to ${mealName.toLowerCase()}`);
  };
  const removeFood = (id) => updateDay({meals:day.meals.filter(x=>x.id!==id)});
  const resetExpenseForm = () => {
    setEditingExpenseId(null);
    setExpenseTitle("");
    setExpenseAmount("");
    setExpenseMethod("Google Pay");
    setExpenseNote("");
    setExpenseError("");
  };
  const submitExpense = (event) => {
    event.preventDefault();
    const amount=Number(expenseAmount);
    if(!expenseTitle.trim()||!Number.isFinite(amount)||amount<=0||amount>1_000_000) {
      setExpenseError("Enter a title and an amount greater than ₹0 (up to ₹10,00,000).");
      return;
    }
    const entry={
      id:editingExpenseId||(crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random())),
      date:expenseDate,
      title:expenseTitle.trim(),
      amount:Math.round(amount*100)/100,
      paymentMethod:expenseMethod,
      note:expenseNote.trim()
    };
    setExpenses(current=>editingExpenseId?current.map(item=>item.id===editingExpenseId?entry:item):[...current,entry]);
    setExpenseMonth(expenseDate.slice(0,7));
    resetExpenseForm();
    notify(editingExpenseId?"Expense updated":"Expense added");
  };
  const editExpense = (entry) => {
    setEditingExpenseId(entry.id);
    setExpenseDate(entry.date);
    setExpenseTitle(entry.title);
    setExpenseAmount(String(entry.amount));
    setExpenseMethod(entry.paymentMethod);
    setExpenseNote(entry.note||"");
    setExpenseMonth(entry.date.slice(0,7));
    setExpenseError("");
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const addExpenseForDay = (dayKey) => {
    resetExpenseForm();
    setExpenseDate(dayKey);
    setExpenseMonth(dayKey.slice(0,7));
    window.scrollTo({top:0,behavior:"smooth"});
    window.setTimeout(()=>expenseTitleRef.current?.focus(),300);
  };
  const deleteExpense = (id) => {
    setExpenses(current=>current.filter(item=>item.id!==id));
    if(editingExpenseId===id) resetExpenseForm();
  };
  const addCustom = () => {
    if(!customName.trim() || customKcal==="" || customProtein==="") return;
    addFood({name:customName.trim(),serving:"custom serving",kcal:Number(customKcal),protein:Number(customProtein),carbs:Number(customCarbs)||0,fat:Number(customFat)||0,calcium:Number(customCalcium)||0},1,meal);
    setCustomName("");setCustomKcal("");setCustomProtein("");setCustomCarbs("");setCustomFat("");setCustomCalcium("");
  };
  const addSuggestion = (suggestion, mealName, servings=1) => {
    const previousGroup = plannedGroupFor(day.meals,mealName);
    const groupId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random());
    const entries = suggestion.foods.map(([id,q])=>{
      const f=FOOD_DB.find(x=>x.id===id);
      const quantity=q*servings;
      return {id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),groupId,groupName:suggestion.title,name:f.name,meal:mealName,qty:quantity,serving:f.serving,kcal:round(f.kcal*quantity),protein:round(f.protein*quantity),carbs:round(f.carbs*quantity),fat:round(f.fat*quantity),calcium:round(f.calcium*quantity)};
    });
    const retainedMeals=previousGroup?day.meals.filter(entry=>entry.groupId!==previousGroup.groupId):day.meals;
    updateDay({meals:[...retainedMeals,...entries]});
    notify(previousGroup?`${previousGroup.groupName} swapped for ${suggestion.title}`:`${suggestion.title} added to your log`);
  };

  const week = useMemo(()=>{
    const result=[];
    for(let i=6;i>=0;i--){
      const d=new Date();d.setDate(d.getDate()-i);const key=d.toISOString().slice(0,10);
      const meals=(logs[key]||emptyDay()).meals;
      result.push({key,label:new Date(key+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short"}),protein:sum(meals,"protein"),kcal:sum(meals,"kcal")});
    }
    return result;
  },[logs]);
  const maxProtein=Math.max(profile.protein,...week.map(x=>x.protein),1);
  const filteredFoods=FOOD_DB.filter(f=>(category==="All"||category==="Indian"&&f.indian||category==="Protein"&&f.protein>=5||category==="Calcium"&&f.calcium>=50||category==="Carbs"&&f.carbs>=15)&&f.name.toLowerCase().includes(query.toLowerCase()));
  const currentMealGroups=useMemo(()=>Object.fromEntries(["Breakfast","Lunch","Dinner"].map(mealName=>[mealName,plannedGroupFor(day.meals,mealName)])),[day.meals]);
  const remainingKcal=Math.max(0,Number(profile.calories||0)-totals.kcal);
  const remainingProtein=Math.max(0,Number(profile.protein||0)-totals.protein);
  const currentMonthKey=todayKey().slice(0,7);
  const currentMonthExpenses=useMemo(()=>expenses.filter(item=>item.date?.startsWith(currentMonthKey)),[expenses,currentMonthKey]);
  const currentMonthTotal=currentMonthExpenses.reduce((total,item)=>total+item.amount,0);
  const monthExpenses=useMemo(()=>expenses.filter(item=>item.date?.startsWith(expenseMonth)).sort((a,b)=>b.date.localeCompare(a.date)),[expenses,expenseMonth]);
  const expensesByDay=useMemo(()=>{
    const groups=new Map();
    for(const entry of monthExpenses) groups.set(entry.date,[...(groups.get(entry.date)||[]),entry]);
    return [...groups.entries()];
  },[monthExpenses]);
  const expenseMonthLabel=new Date(`${expenseMonth}-01T12:00:00`).toLocaleDateString("en-IN",{month:"long",year:"numeric"});
  const monthExpenseTotal=monthExpenses.reduce((total,item)=>total+item.amount,0);
  const mealIdeas=useMemo(()=>Object.fromEntries(Object.entries(SUGGESTIONS).map(([mealName,items])=>{
    const ideas=items.filter(item=>matchesDiet(item,profile.diet||"No restrictions")&&matchesAvoidList(item,profile.avoidIngredients||""));
    ideas.sort((first,second)=>{
      const score=item=>{
        const macros=mealMacros(item);
        const calorieOverage=Math.max(0,macros.kcal-remainingKcal)/Math.max(1,Number(profile.calories)||1);
        const proteinShortfall=Math.max(0,remainingProtein-macros.protein)/Math.max(1,Number(profile.protein)||1);
        return calorieOverage*2+proteinShortfall*0.4;
      };
      return score(first)-score(second);
    });
    return [mealName,ideas];
  })),[profile.diet,profile.avoidIngredients,profile.calories,profile.protein,remainingKcal,remainingProtein]);

  if(authStatus==="checking") return <main className="auth-page"><section className="auth-card"><div className="brand auth-brand"><div className="brand-mark"><Activity size={22}/></div><div><b>fuel<span>fit</span></b><small>YOUR DAILY NUTRITION</small></div></div><p className="auth-intro">Connecting to your secure account…</p></section></main>;
  if(authStatus!=="signed-in") return <AuthScreen onAuthenticate={handleAuthenticate} onRetry={()=>setAuthCheck(value=>value+1)} unavailableMessage={authStatus==="unavailable"?authError:""}/>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Activity size={22}/></div><div><b>fuel<span>fit</span></b><small>YOUR DAILY NUTRITION</small></div></div>
      <div className="side-label">WORKSPACE</div>
      {[
        ["Overview",BarChart3],["Food diary",Utensils],["Meal planner",Apple],["Expenses",Wallet],["Progress",Activity]
      ].map(([name,Icon])=><button key={name} className={`nav-item ${tab===name?"active":""}`} onClick={()=>setTab(name)}><Icon size={18}/>{name}</button>)}
      <div className="side-label second">PERSONAL</div>
      <button className="nav-item" onClick={()=>setShowProfile(true)}><Settings size={18}/>Profile & targets</button>
      <div className="sidebar-bottom"><div className="mini-avatar">FF</div><div><b>{profile.name}</b><small>{profile.goal}</small></div><button className="icon-btn" onClick={()=>setShowProfile(true)} aria-label="Edit profile"><Settings size={16}/></button></div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">YOUR HEALTH, ONE DAY AT A TIME</div><h1>{tab==="Overview"?"Good day. Let's fuel your goals.":tab}</h1></div>
        <div className="top-actions">{tab!=="Expenses"&&<label className="date-pill date-picker"><CalendarDays size={16}/><input aria-label="Choose diary date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><ChevronDown size={14}/></label>}<span className={`cloud-status ${syncStatus==="error"?"failed":""}`} role="status" title={syncStatus==="error"?syncError:""}>{syncStatus==="saving"?"Saving…":syncStatus==="error"?"Save failed":"Synced"}</span>{syncStatus==="error"&&<button className="text-btn" onClick={()=>setSyncRetry(value=>value+1)}>Retry</button>}<span className="account-name">{authUser?.username}</span><button className="avatar" onClick={()=>setShowProfile(true)}>FF</button><button className="signout-btn" disabled={syncStatus==="saving"} onClick={handleSignOut}>Sign out</button></div>
      </header>

      {tab==="Overview" && <>
        <section className="hero-card">
          <div className="hero-copy"><span className="hero-kicker"><Sparkles size={14}/> TODAY'S SNAPSHOT</span><h2>Small choices.<br/><em>Stronger you.</em></h2><p>Build consistency with balanced meals, enough protein and smart training.</p><button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={17}/> Log food</button></div>
          <div className="hero-art"><div className="orbit orbit-one"></div><div className="orbit orbit-two"></div><div className="hero-plate"><Salad size={70}/></div><div className="float-tag tag-protein"><b>{Math.round(totals.protein)}g</b><small>protein today</small></div><div className="float-tag tag-water"><Droplets size={16}/><b>{day.water} glasses</b></div></div>
        </section>

        <div className="section-heading"><div><h2>Daily nutrition</h2><p>Track your intake against your personal targets.</p></div><button className="text-btn" onClick={()=>setShowProfile(true)}>Edit targets <Settings size={14}/></button></div>
        <section className="macro-grid">
          <MacroCard title="Calories" value={totals.kcal} target={profile.calories} unit="kcal" icon={Flame} color="orange"/>
          <MacroCard title="Protein" value={totals.protein} target={profile.protein} unit="g" icon={Dumbbell} color="green"/>
          <MacroCard title="Carbs" value={totals.carbs} target={profile.carbs} unit="g" icon={Apple} color="blue"/>
          <MacroCard title="Healthy fats" value={totals.fat} target={profile.fat} unit="g" icon={Activity} color="purple"/>
        </section>

        <section className="panel dashboard-expense-card"><div className="panel-heading"><div><h3><Wallet size={16}/> Monthly expenses</h3><p>{currentMonthExpenses.length} expense{currentMonthExpenses.length===1?"":"s"} this month</p></div><button className="text-btn" onClick={()=>setTab("Expenses")}>Manage →</button></div><div className="dashboard-expense-total">{formatRupees(currentMonthTotal)}</div><p className="helper-text">Total spent in {new Date(`${currentMonthKey}-01T12:00:00`).toLocaleDateString("en-IN",{month:"long"})}</p></section>

        <div className="content-grid">
          <section className="panel">
            <div className="panel-heading"><div><h3>Today's food diary</h3><p>{day.meals.length} food entries logged</p></div><button className="small-add" onClick={()=>setShowAdd(true)}><Plus size={15}/> Add food</button></div>
            {["Breakfast","Lunch","Dinner","Snacks"].map(m=>{
              const rows=day.meals.filter(x=>x.meal===m);
              return <div className="meal-group" key={m}><div className="meal-title"><span>{m==="Breakfast"?"☀️":m==="Lunch"?"🥗":m==="Dinner"?"🌙":"🍎"} {m}</span><small>{Math.round(sum(rows,"kcal"))} kcal · {Math.round(sum(rows,"protein"))}g protein</small></div>
                {rows.length?rows.map(x=><div className="food-row" key={x.id}><div className="food-dot"><Utensils size={15}/></div><div className="food-info"><b>{x.name}</b><small>{x.qty} × {x.serving}</small></div><div className="food-numbers"><b>{Math.round(x.kcal)} kcal</b><small>{round(x.protein)}g protein</small></div><button className="delete-btn" onClick={()=>removeFood(x.id)} aria-label="Remove food"><Trash2 size={15}/></button></div>):<div className="empty-meal">Nothing logged yet. <button onClick={()=>setShowAdd(true)}>Add food</button></div>}
              </div>
            })}
          </section>

          <div className="right-stack">
            <section className="panel calcium-panel"><div className="panel-heading"><div><h3>Bone health</h3><p>Daily calcium intake</p></div><div className="calcium-icon">✳</div></div><div className="calcium-value">{Math.round(totals.calcium)}<span> / {profile.calcium} mg</span></div><Progress value={totals.calcium} target={profile.calcium} color="teal"/><p className="helper-text">Milk, curd, ragi and calcium-set paneer can help you reach your daily calcium target.</p></section>
            <section className="panel water-panel"><div className="panel-heading"><div><h3>Water tracker</h3><p>Keep hydration in focus</p></div><Droplets color="#4b9fe8"/></div><div className="water-count">{day.water}<span> / 8 glasses</span></div><div className="water-glasses">{Array.from({length:8},(_,i)=><button key={i} className={i<day.water?"filled":""} onClick={()=>updateDay({water:i+1})} aria-label={`Set water to ${i+1} glasses`}><Droplets size={17}/></button>)}</div><button className="water-reset" onClick={()=>updateDay({water:0})}>Reset water</button></section>
          </div>
        </div>

        <section className="panel weekly-panel"><div className="panel-heading"><div><h3>Protein consistency</h3><p>Your last 7 days compared with your {profile.protein}g daily target</p></div><span className="legend"><i></i> Protein (g)</span></div><div className="chart">{week.map(d=><div className="chart-col" key={d.key}><div className="bar-wrap"><div className="target-line" style={{bottom:`${Math.min(100,profile.protein/maxProtein*100)}%`}}></div><div className={`bar ${d.protein>=profile.protein?"hit":""}`} style={{height:`${Math.max(d.protein?4:0,d.protein/maxProtein*100)}%`}} title={`${d.protein}g`}></div></div><small>{d.label}</small><b>{Math.round(d.protein)}g</b></div>)}</div><div className="chart-note"><span className="note-dot"></span> Dashed line = daily protein goal. Empty days mean no food has been logged.</div></section>

        <section className="panel suggestion-panel"><div className="panel-heading"><div><h3><Sparkles size={17}/> Suggested for you</h3><p>Ideas are filtered by your preferences and ranked against today's remaining targets.</p></div><button className="text-btn" onClick={()=>setTab("Meal planner")}>See meal planner →</button></div>{mealIdeas.Breakfast.length?<div className="suggestion-grid">{mealIdeas.Breakfast.slice(0,2).map((s,i)=><SuggestionCard key={s.title} item={s} emoji={i===0?"🍳":"🥞"} highlight={i===0} isSwap={Boolean(currentMealGroups.Breakfast)} isCurrent={currentMealGroups.Breakfast?.groupName===s.title} onAdd={servings=>addSuggestion(s,"Breakfast",servings)}/>)}</div>:<p className="empty-meal">No breakfast ideas match these preferences. Update your diet or avoid list in Profile & targets.</p>}</section>
      </>}

      {tab==="Food diary" && <><div className="section-heading"><div><h2>Your food diary</h2><p>Everything you eat, in one simple place.</p></div><button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add food</button></div><div className="panel"><div className="diary-summary"><b>{Math.round(totals.kcal)} kcal</b><span>{Math.round(totals.protein)}g protein today</span><span>{day.meals.length} entries</span></div>{day.meals.length?day.meals.map(x=><div className="food-row diary-row" key={x.id}><div className="food-dot"><Utensils size={15}/></div><div className="food-info"><b>{x.name}</b><small>{x.meal} · {x.qty} × {x.serving}</small></div><div className="food-numbers"><b>{Math.round(x.kcal)} kcal</b><small>P {x.protein}g · C {x.carbs}g · F {x.fat}g</small></div><button className="delete-btn" onClick={()=>removeFood(x.id)}><Trash2 size={15}/></button></div>):<EmptyState onAdd={()=>setShowAdd(true)}/>}</div></>}

      {tab==="Expenses" && <>
        <div className="section-heading"><div><h2>Monthly expenses</h2><p>Add, update, and review your daily spending and notes.</p></div><label className="expense-month-picker">Month<input type="month" value={expenseMonth} onChange={e=>setExpenseMonth(e.target.value||todayKey().slice(0,7))}/></label></div>
        <section className="expense-summary-grid">
          <div className="panel expense-stat"><span>Total spent · {expenseMonthLabel}</span><b>{formatRupees(monthExpenseTotal)}</b></div>
          <div className="panel expense-stat"><span>Expenses this month</span><b>{monthExpenses.length}</b></div>
        </section>
        <div className="expense-layout">
          <form className="panel expense-form" onSubmit={submitExpense}>
            <div className="panel-heading"><div><h3>{editingExpenseId?"Update expense":"Add an expense"}</h3><p>Log multiple purchases for any day.</p></div><Wallet size={19}/></div>
            <div className="expense-fields">
              <label className="field">Date<input type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)} required/></label>
              <label className="field">What was it for?<input ref={expenseTitleRef} type="text" maxLength="120" placeholder="e.g. Groceries, lunch, fuel" value={expenseTitle} onChange={e=>setExpenseTitle(e.target.value)} required/></label>
              <label className="field">Amount (INR)<input type="number" min="0.01" max="1000000" step="0.01" placeholder="0.00" value={expenseAmount} onChange={e=>setExpenseAmount(e.target.value)} required/></label>
              <label className="field">Paid with<select value={expenseMethod} onChange={e=>setExpenseMethod(e.target.value)}>{PAYMENT_METHODS.map(method=><option key={method}>{method}</option>)}</select></label>
              <label className="field expense-note-field">Note (optional)<textarea maxLength="500" rows="3" placeholder="Add a note or details" value={expenseNote} onChange={e=>setExpenseNote(e.target.value)}/></label>
            </div>
            {expenseError&&<p className="auth-error" role="alert">{expenseError}</p>}
            <div className="expense-form-actions"><button className="primary-btn" type="submit"><Check size={16}/>{editingExpenseId?"Save changes":"Add expense"}</button>{editingExpenseId&&<button className="secondary-btn" type="button" onClick={resetExpenseForm}>Cancel edit</button>}</div>
          </form>
          <section className="panel expense-history">
            <div className="panel-heading"><div><h3>{expenseMonthLabel} activity</h3><p>{monthExpenses.length} recorded expense{monthExpenses.length===1?"":"s"}</p></div></div>
            {expensesByDay.length?expensesByDay.map(([dayKey,entries])=><details className="expense-day" key={dayKey} open={dayKey===todayKey()}>
              <summary className="expense-day-heading">
                <span><b>{dateLabel(dayKey)}</b><small>{entries.length} transaction{entries.length===1?"":"s"}</small></span>
                <span className="expense-day-total">{formatRupees(entries.reduce((total,item)=>total+item.amount,0))}<ChevronDown size={16}/></span>
              </summary>
              <div className="expense-day-actions"><button type="button" className="small-add" onClick={()=>addExpenseForDay(dayKey)}><Plus size={14}/> Add transaction to this day</button></div>
              {entries.map(entry=><div className="expense-row" key={entry.id}>
                <div className="expense-row-icon"><Wallet size={15}/></div>
                <div className="expense-row-info"><b>{entry.title}</b><small>{entry.paymentMethod}{entry.note?` · ${entry.note}`:""}</small></div>
                <strong>{formatRupees(entry.amount)}</strong>
                <button className="icon-btn" type="button" aria-label={`Edit ${entry.title}`} onClick={()=>editExpense(entry)}><Pencil size={14}/></button>
                <button className="delete-btn" type="button" aria-label={`Delete ${entry.title}`} onClick={()=>deleteExpense(entry.id)}><Trash2 size={15}/></button>
              </div>)}
            </details>):<div className="empty-state"><div className="empty-icon"><Wallet/></div><h3>No expenses this month</h3><p>Add your first expense to start tracking your monthly spend.</p></div>}
          </section>
        </div>
      </>}

      {tab==="Meal planner" && <><div className="section-heading"><div><h2>Your meal ideas</h2><p>Filtered by your diet and avoid list; ranked using today's remaining calorie and protein targets. All nutrition values are estimates.</p></div><button className="text-btn" onClick={()=>setShowProfile(true)}><Settings size={14}/> Preferences</button></div>{Object.entries(mealIdeas).map(([m,items])=><section className="planner-section" key={m}><h3>{m==="Breakfast"?"☀️":m==="Lunch"?"🥗":"🌙"} {m}</h3>{currentMealGroups[m]&&<p className="current-meal-note">In your diary: {currentMealGroups[m].groupName}</p>}{items.length?<div className="suggestion-grid">{items.map((s,i)=><SuggestionCard key={s.title} item={s} emoji={m==="Breakfast"?"🍳":m==="Lunch"?"🍱":"🍲"} highlight={i===0} isSwap={Boolean(currentMealGroups[m])} isCurrent={currentMealGroups[m]?.groupName===s.title} onAdd={servings=>addSuggestion(s,m,servings)}/>)}</div>:<p className="empty-meal">No meal ideas match your preferences. Update your diet or avoid list in Profile & targets.</p>}</section>)}</>}

      {tab==="Progress" && <><div className="section-heading"><div><h2>Your progress</h2><p>Consistency beats perfection. Review your last seven days.</p></div></div><section className="macro-grid"><MacroCard title="Avg. protein" value={round(week.reduce((a,b)=>a+b.protein,0)/7)} target={profile.protein} unit="g/day" icon={Dumbbell} color="green"/><MacroCard title="Avg. calories" value={Math.round(week.reduce((a,b)=>a+b.kcal,0)/7)} target={profile.calories} unit="kcal/day" icon={Flame} color="orange"/><MacroCard title="Workout days" value={week.filter(x=>(logs[x.key]||{}).workout).length} target={4} unit="days" icon={Activity} color="blue"/><MacroCard title="Logged days" value={week.filter(x=>x.kcal>0).length} target={7} unit="days" icon={CalendarDays} color="purple"/></section><section className="panel weekly-panel"><div className="panel-heading"><div><h3>Daily protein</h3><p>Grams of protein logged each day</p></div></div><div className="chart">{week.map(d=><div className="chart-col" key={d.key}><div className="bar-wrap"><div className="target-line" style={{bottom:`${Math.min(100,profile.protein/maxProtein*100)}%`}}></div><div className={`bar ${d.protein>=profile.protein?"hit":""}`} style={{height:`${Math.max(d.protein?4:0,d.protein/maxProtein*100)}%`}}></div></div><small>{d.label}</small><b>{Math.round(d.protein)}g</b></div>)}</div></section><section className="panel workout-panel"><div><h3><Dumbbell size={18}/> Workout completed today?</h3><p>Mark your training day to keep your weekly consistency visible.</p></div><button className={`workout-toggle ${day.workout?"done":""}`} onClick={()=>updateDay({workout:!day.workout})}>{day.workout?<><Check size={16}/> Completed</>:<>Mark complete</>}</button></section></>}

      <footer>FuelFit · Your diary, expenses, and profile sync to your private account. <button onClick={()=>setShowProfile(true)}>Edit profile & targets</button></footer>
    </main>

    {showAdd && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAdd(false)}}><div className="modal"><div className="modal-head"><div><span className="eyebrow">FOOD DIARY</span><h2>Add what you ate</h2></div><button className="icon-btn" onClick={()=>setShowAdd(false)}><X/></button></div><label className="field-label">Meal</label><div className="meal-tabs">{["Breakfast","Lunch","Dinner","Snacks"].map(m=><button key={m} className={meal===m?"selected":""} onClick={()=>setMeal(m)}>{m}</button>)}</div><div className="search-box"><Search size={17}/><input placeholder="Search dosa, idli, poha, chicken..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="filter-tabs">{["All","Indian","Protein","Calcium","Carbs"].map(c=><button key={c} className={category===c?"chosen":""} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="food-picker">{filteredFoods.map(f=><button key={f.id} className={`food-option ${selectedFood.id===f.id?"picked":""}`} onClick={()=>setSelectedFood(f)}><div><b>{f.name}</b><small>{f.serving} · {f.kcal} kcal · {f.protein}g protein</small></div>{selectedFood.id===f.id?<Check size={17}/>:<Plus size={17}/>}</button>)}</div><div className="quantity-row"><div><label className="field-label">Servings / quantity</label><input type="number" min="0.1" step="0.5" value={quantity} onChange={e=>setQuantity(e.target.value)}/></div><button className="primary-btn" onClick={()=>addFood(selectedFood,quantity,meal)}><Plus size={16}/> Add to diary</button></div><details className="custom-entry"><summary>Add a custom food manually</summary><div className="custom-grid"><input placeholder="Food name" value={customName} onChange={e=>setCustomName(e.target.value)}/><input type="number" placeholder="Calories" value={customKcal} onChange={e=>setCustomKcal(e.target.value)}/><input type="number" placeholder="Protein (g)" value={customProtein} onChange={e=>setCustomProtein(e.target.value)}/><input type="number" placeholder="Carbs (g, optional)" value={customCarbs} onChange={e=>setCustomCarbs(e.target.value)}/><input type="number" placeholder="Fat (g, optional)" value={customFat} onChange={e=>setCustomFat(e.target.value)}/><input type="number" placeholder="Calcium (mg, optional)" value={customCalcium} onChange={e=>setCustomCalcium(e.target.value)}/><button className="secondary-btn" onClick={addCustom}>Add custom food</button></div><small>Nutrition values are approximate per listed serving. Add any details you know; omitted optional macros default to zero.</small></details></div></div>}

    {showProfile && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowProfile(false)}}><div className="modal profile-modal"><div className="modal-head"><div><span className="eyebrow">PERSONALISE YOUR TRACKER</span><h2>Profile & daily targets</h2></div><button className="icon-btn" onClick={()=>setShowProfile(false)}><X/></button></div><div className="form-grid"><Field label="Name" value={profile.name} onChange={v=>setProfile({...profile,name:v})}/><Field label="Weight (kg)" value={profile.weight} onChange={v=>setProfile({...profile,weight:Number(v)})}/><Field label="Height (cm)" value={profile.height} onChange={v=>setProfile({...profile,height:Number(v)})}/><div className="field"><label>Goal</label><select value={profile.goal} onChange={e=>setProfile({...profile,goal:e.target.value})}><option>Muscle gain + strength</option><option>Fat loss + muscle gain</option><option>General fitness</option><option>Weight maintenance</option></select></div><div className="field"><label>Diet preference</label><select value={profile.diet||"No restrictions"} onChange={e=>setProfile({...profile,diet:e.target.value})}><option>No restrictions</option><option>Vegetarian</option><option>Eggetarian</option><option>Vegan</option></select></div><div className="field"><label>Avoid ingredients</label><input type="text" placeholder="Comma-separated, e.g. peanuts, milk" value={profile.avoidIngredients||""} onChange={e=>setProfile({...profile,avoidIngredients:e.target.value})}/></div><Field label="Calories (kcal)" value={profile.calories} onChange={v=>setProfile({...profile,calories:Number(v)})}/><Field label="Protein (g)" value={profile.protein} onChange={v=>setProfile({...profile,protein:Number(v)})}/><Field label="Carbs (g)" value={profile.carbs} onChange={v=>setProfile({...profile,carbs:Number(v)})}/><Field label="Fat (g)" value={profile.fat} onChange={v=>setProfile({...profile,fat:Number(v)})}/><Field label="Calcium (mg)" value={profile.calcium} onChange={v=>setProfile({...profile,calcium:Number(v)})}/></div><div className="profile-note"><CircleHelp size={16}/> Targets and meal values are estimates. Avoid filters only check listed ingredients; they cannot guarantee allergy safety or prevent cross-contamination. Verify recipes and food labels.</div><button className="primary-btn full-btn" onClick={()=>setShowProfile(false)}>Save profile</button></div></div>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function Progress({value,target,color}) { return <div className="progress-track"><div className={`progress-fill ${color||""}`} style={{width:`${Math.min(100,value/Math.max(1,target)*100)}%`}}/></div>; }
function MacroCard({title,value,target,unit,icon:Icon,color}) {
  const pct=Math.round(value/Math.max(1,target)*100);
  return <div className={`macro-card ${color}`}><div className="macro-top"><span>{title}</span><div className="macro-icon"><Icon size={17}/></div></div><div className="macro-value">{Math.round(value*10)/10}<small> {unit}</small></div><Progress value={value} target={target}/><div className="macro-foot"><span>{pct}% of goal</span><span>Goal {target}{unit==="kcal"?"":" "+unit}</span></div></div>;
}
function SuggestionCard({item,emoji,onAdd,highlight=false,isSwap=false,isCurrent=false}) {
  const [servings,setServings]=useState(1);
  const foods=item.foods.map(([id,q])=>{const f=FOOD_DB.find(x=>x.id===id);return {f,q};});
  const kcal=foods.reduce((a,x)=>a+x.f.kcal*x.q,0)*servings, protein=foods.reduce((a,x)=>a+x.f.protein*x.q,0)*servings;
  return <div className="suggestion-card"><div className="suggestion-emoji">{emoji}</div><div className="suggestion-meta"><span>{item.tag}</span><span>◷ {item.time}</span></div>{highlight&&<span className="fit-badge">{isCurrent?"In your diary":"Best fit today"}</span>}<h4>{item.title}</h4><p>{item.desc}</p><div className="suggestion-stats"><b>{Math.round(kcal)} <small>kcal</small></b><b>{Math.round(protein)}g <small>protein</small></b></div><div className="serving-control"><span>Portions</span><button aria-label={`Decrease ${item.title} portions`} disabled={servings<=0.5} onClick={()=>setServings(value=>Math.max(0.5,round(value-0.5)))}>−</button><b aria-live="polite">{servings}</b><button aria-label={`Increase ${item.title} portions`} disabled={servings>=10} onClick={()=>setServings(value=>Math.min(10,round(value+0.5)))}>+</button></div><button className="secondary-btn" disabled={isCurrent} onClick={()=>onAdd(servings)}><Plus size={15}/> {isCurrent?"Current choice":isSwap?"Swap this meal":"Add this meal"}</button></div>;
}
function Field({label,value,onChange}) { return <div className="field"><label>{label}</label><input type={label==="Name"?"text":"number"} value={value} onChange={e=>onChange(e.target.value)}/></div>; }
function EmptyState({onAdd}) { return <div className="empty-state"><div className="empty-icon"><Utensils/></div><h3>Your diary is ready</h3><p>Add your first meal to start seeing your nutrition totals.</p><button className="primary-btn" onClick={onAdd}><Plus size={16}/> Add food</button></div>; }

export default App;
