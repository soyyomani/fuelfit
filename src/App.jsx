import React, { useEffect, useMemo, useRef, useState } from "react";
import AuthScreen from "./AuthScreen.jsx";
import { authenticate as authenticateAccount, checkSession, endSession, loadAccountData, saveAccountData } from "./api.js";
import { fetchExerciseCategories, fetchExercisesByCategory } from "./exerciseCatalog.js";
import { calculateNutritionTargets } from "./nutrition.js";
import foodCatalogUrl from "./food-catalog.json?url";
import { filterFoods, scaleFoodNutrition } from "./foodUtils.js";
import "./profile-diary.css";
import {
  Activity, Apple, BarChart3, CalendarDays, Check, ChevronDown,
  CircleHelp, Dumbbell, Flame, Plus, Search, Settings, Sparkles,
  Trash2, Utensils, X, Droplets, Salad, Wallet, Pencil
} from "lucide-react";

const LOCAL_INDIAN_FOODS = [
  { id:"poha", name:"Vegetable poha", serving:"1 cup", kcal:250, protein:5, carbs:45, fat:6, calcium:20, indian:true, source:"FuelFit estimate" },
  { id:"upma", name:"Vegetable upma", serving:"1 cup", kcal:230, protein:6, carbs:36, fat:7, calcium:25, indian:true, source:"FuelFit estimate" },
  { id:"chole", name:"Chole masala", serving:"1 cup", kcal:280, protein:12, carbs:40, fat:8, calcium:80, indian:true, source:"FuelFit estimate" },
  { id:"rajma", name:"Rajma curry", serving:"1 cup", kcal:225, protein:14, carbs:38, fat:2, calcium:55, indian:true, source:"FuelFit estimate" },
  { id:"aloo-paratha", name:"Aloo paratha", serving:"1 medium", kcal:260, protein:6, carbs:39, fat:9, calcium:35, indian:true, source:"FuelFit estimate" },
  { id:"dal-tadka", name:"Dal tadka", serving:"1 cup", kcal:180, protein:10, carbs:24, fat:6, calcium:40, indian:true, source:"FuelFit estimate" },
  { id:"khichdi", name:"Moong dal khichdi", serving:"1 cup", kcal:210, protein:8, carbs:34, fat:5, calcium:35, indian:true, source:"FuelFit estimate" },
  { id:"besan-chilla", name:"Besan chilla", serving:"2 small", kcal:220, protein:12, carbs:26, fat:8, calcium:30, indian:true, source:"FuelFit estimate" },
  { id:"millet-roti", name:"Bajra roti", serving:"1 medium", kcal:220, protein:5, carbs:39, fat:5, calcium:20, indian:true, source:"FuelFit estimate" },
  { id:"ragi", name:"Ragi flour, dry", serving:"30 g", kcal:101, protein:2.2, carbs:21.7, fat:0.6, calcium:111, indian:true, source:"FuelFit estimate" }
];
const INITIAL_PROFILE = {
  firstName: "", lastName: "", age: "", formulaSex: "average", activityLevel: "",
  weight: 73, height: 168, goal: "Muscle gain + strength",
  calories: 2400, protein: 130, carbs: 280, fat: 75, calcium: 1000
};

const todayKey = () => new Date().toISOString().slice(0,10);
const dateLabel = (key) => new Date(key+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});
const formatRupees = (amount) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(amount||0);
const PAYMENT_METHODS = ["Google Pay","PhonePe","iMobile Pay","Paytm","Cash","Card","Bank transfer","Other"];
const emptyDay = () => ({ meals: [], water: 0, workout: false, notes: "" });
const emptyGymWorkout = () => ({ type: "Strength training", duration: 0, exercises: [], notes: "" });
const gymCategoryLabel = (category) => category==="Abs"?"Core":category;
const readStore = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const round = (n) => Math.round((n + Number.EPSILON) * 10) / 10;
const sum = (items, key) => round(items.reduce((a,b)=>a + (Number(b[key]) || 0),0));
const normalizeProfile = (profile) => {
  const saved=profile&&typeof profile==="object"?profile:{};
  const legacyName=typeof saved.name==="string"&&saved.name!=="Your profile"?saved.name.trim():"";
  const [legacyFirstName="",...legacyLastName]=legacyName.split(/\s+/);
  const normalized={
    ...INITIAL_PROFILE,
    ...saved,
    firstName:typeof saved.firstName==="string"?saved.firstName:legacyFirstName,
    lastName:typeof saved.lastName==="string"?saved.lastName:legacyLastName.join(" "),
    age:saved.age??"",
    formulaSex:["female","male","average"].includes(saved.formulaSex)?saved.formulaSex:"average",
    activityLevel:saved.activityLevel??""
  };
  delete normalized.name;
  delete normalized.diet;
  delete normalized.avoidIngredients;
  return normalized;
};
const profileInitials = (profile,fallback="FF") => {
  const initials=`${profile.firstName?.trim().charAt(0)||""}${profile.lastName?.trim().charAt(0)||""}`.toUpperCase();
  return initials||fallback.trim().slice(0,2).toUpperCase()||"FF";
};

function ExerciseImage({exercise,compact=false}) {
  const [failed,setFailed]=useState(false);
  return <div className={`gym-exercise-image ${compact?"compact":""}`}>
    {exercise?.imageUrl&&!failed?<img src={exercise.imageUrl} alt="" loading="lazy" onError={()=>setFailed(true)}/>:<Dumbbell size={compact?15:19}/>}
  </div>;
}

function App() {
  const [authStatus,setAuthStatus] = useState("checking");
  const [authUser,setAuthUser] = useState(null);
  const [authError,setAuthError] = useState("");
  const [authNotice,setAuthNotice] = useState("");
  const [authCheck,setAuthCheck] = useState(0);
  const [dataReady,setDataReady] = useState(false);
  const [syncStatus,setSyncStatus] = useState("saved");
  const [syncError,setSyncError] = useState("");
  const [syncRetry,setSyncRetry] = useState(0);
  const [profile,setProfile] = useState(()=>normalizeProfile(readStore("fuelfit-profile",{})));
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
  const datePickerRef=useRef(null);
  const [showAdd,setShowAdd] = useState(false);
  const [showProfile,setShowProfile] = useState(false);
  const [foodCatalogFoods,setFoodCatalogFoods] = useState([]);
  const [foodCatalogLoaded,setFoodCatalogLoaded] = useState(false);
  const [foodCatalogLoading,setFoodCatalogLoading] = useState(false);
  const [foodCatalogError,setFoodCatalogError] = useState("");
  const [foodCatalogRetry,setFoodCatalogRetry] = useState(0);
  const foodCatalogRequestRef = useRef(false);
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("All");
  const [selectedFood,setSelectedFood] = useState(LOCAL_INDIAN_FOODS[0]);
  const [quantity,setQuantity] = useState("1");
  const [meal,setMeal] = useState("Breakfast");
  const [customName,setCustomName] = useState("");
  const [customKcal,setCustomKcal] = useState("");
  const [customProtein,setCustomProtein] = useState("");
  const [customCarbs,setCustomCarbs] = useState("");
  const [customFat,setCustomFat] = useState("");
  const [customCalcium,setCustomCalcium] = useState("");
  const [customError,setCustomError] = useState("");
  const [exerciseDraft,setExerciseDraft] = useState({name:"",sets:"3",reps:"10",weight:""});
  const [editingExerciseId,setEditingExerciseId] = useState(null);
  const [showExerciseLibrary,setShowExerciseLibrary] = useState(false);
  const [exerciseCategories,setExerciseCategories] = useState([]);
  const [selectedExerciseCategory,setSelectedExerciseCategory] = useState(null);
  const [catalogExercises,setCatalogExercises] = useState([]);
  const [catalogSearch,setCatalogSearch] = useState("");
  const [catalogCategoriesLoading,setCatalogCategoriesLoading] = useState(false);
  const [catalogExercisesLoading,setCatalogExercisesLoading] = useState(false);
  const [catalogError,setCatalogError] = useState("");
  const [catalogRetry,setCatalogRetry] = useState(0);
  const [selectedCatalogExercise,setSelectedCatalogExercise] = useState(null);
  const [showCustomExerciseForm,setShowCustomExerciseForm] = useState(false);
  const exerciseCatalogCacheRef = useRef({});
  const exerciseLicenseMapRef = useRef({});
  const [toast,setToast] = useState("");
  const notify = (message) => { setToast(message); window.setTimeout(()=>setToast(""),3000); };
  const openDatePicker=()=>{
    const picker=datePickerRef.current;
    if(!picker)return;
    if(typeof picker.showPicker==="function") {
      picker.showPicker();
      return;
    }
    picker.focus();
    picker.click();
  };
  const clearAccountState = () => {
    localStorage.removeItem("fuelfit-profile");
    localStorage.removeItem("fuelfit-logs");
    localStorage.removeItem("fuelfit-expenses");
    setProfile(INITIAL_PROFILE);
    setLogs({});
    setExpenses([]);
    setDataReady(false);
    setAuthUser(null);
    setSyncStatus("saved");
    setSyncError("");
  };

  useEffect(()=>{
    let active=true;
    const restoreSession=async()=>{
      setAuthStatus("checking");
      setAuthError("");
      try {
        const session=await checkSession();
        const accountData=await loadAccountData();
        if(!active)return;
        setProfile(normalizeProfile(accountData.profile));
        setLogs(accountData.logs||{});
        setExpenses(Array.isArray(accountData.expenses)?accountData.expenses:[]);
        setAuthUser(session.user);
        setAuthNotice("");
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

  useEffect(()=>{
    if(!showAdd||foodCatalogLoaded||foodCatalogRequestRef.current)return;
    foodCatalogRequestRef.current=true;
    setFoodCatalogLoading(true);
    setFoodCatalogError("");
    fetch(foodCatalogUrl)
      .then(response=>{
        if(!response.ok)throw new Error(`Food catalog request failed with status ${response.status}`);
        return response.json();
      })
      .then(data=>{
        if(data.count!==2000||!Array.isArray(data.foods)||data.foods.length!==2000)throw new Error("Food catalog data is incomplete");
        setFoodCatalogFoods(data.foods);
        setFoodCatalogLoaded(true);
      })
      .catch(error=>{
        console.error("Could not load the USDA food catalog",error);
        setFoodCatalogError("The reference food list could not be loaded. Retry or add a custom food.");
        foodCatalogRequestRef.current=false;
      })
      .finally(()=>setFoodCatalogLoading(false));
  },[showAdd,foodCatalogLoaded,foodCatalogRetry]);
  useEffect(()=>localStorage.setItem("fuelfit-profile",JSON.stringify(profile)),[profile]);
  useEffect(()=>localStorage.setItem("fuelfit-logs",JSON.stringify(logs)),[logs]);
  useEffect(()=>localStorage.setItem("fuelfit-expenses",JSON.stringify(expenses)),[expenses]);
  useEffect(()=>{
    setExerciseDraft({name:"",sets:"3",reps:"10",weight:""});
    setEditingExerciseId(null);
    setSelectedCatalogExercise(null);
    setShowCustomExerciseForm(false);
    setShowExerciseLibrary(false);
  },[date]);
  useEffect(()=>{
    if(!showExerciseLibrary||exerciseCategories.length>0)return undefined;
    let active=true;
    const controller=new AbortController();
    setCatalogCategoriesLoading(true);
    setCatalogError("");
    fetchExerciseCategories({signal:controller.signal}).then(({categories,licenses})=>{
      if(!active)return;
      exerciseLicenseMapRef.current=licenses;
      setExerciseCategories(categories);
      setSelectedExerciseCategory(current=>current??categories.find(item=>item.name==="Chest")?.id??categories[0]?.id??null);
    }).catch(error=>{
      if(!active||error.name==="AbortError")return;
      setCatalogError(error.message);
    }).finally(()=>{
      if(active)setCatalogCategoriesLoading(false);
    });
    return ()=>{
      active=false;
      controller.abort();
    };
  },[showExerciseLibrary,exerciseCategories.length,catalogRetry]);
  useEffect(()=>{
    if(!showExerciseLibrary||selectedExerciseCategory===null)return undefined;
    let active=true;
    const controller=new AbortController();
    const cachedExercises=exerciseCatalogCacheRef.current[selectedExerciseCategory];
    if(cachedExercises) {
      setCatalogExercises(cachedExercises);
      setCatalogError("");
      setCatalogExercisesLoading(false);
      return ()=>{active=false;};
    }

    setCatalogExercises([]);
    setCatalogExercisesLoading(true);
    setCatalogError("");
    fetchExercisesByCategory(selectedExerciseCategory,exerciseLicenseMapRef.current,{signal:controller.signal}).then(exercises=>{
      if(!active)return;
      exerciseCatalogCacheRef.current[selectedExerciseCategory]=exercises;
      setCatalogExercises(exercises);
    }).catch(error=>{
      if(!active||error.name==="AbortError")return;
      setCatalogError(error.message);
    }).finally(()=>{
      if(active)setCatalogExercisesLoading(false);
    });
    return ()=>{
      active=false;
      controller.abort();
    };
  },[showExerciseLibrary,selectedExerciseCategory,catalogRetry]);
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

  useEffect(()=>{
    if(authStatus!=="signed-in")return undefined;
    const idleLimit=10*60*1000;
    const sessionRefreshInterval=4*60*1000;
    let active=true;
    let lastActivity=Date.now();
    let lastRefresh=Date.now();
    let idleTimeout;

    const signOutForInactivity=async(message)=>{
      if(!active)return;
      active=false;
      window.clearTimeout(idleTimeout);
      setAuthNotice(message);
      setAuthStatus("signed-out");
      clearAccountState();
      try {
        await endSession();
      } catch(error) {
        console.error("Could not clear the session cookie after automatic sign-out.",error);
        setAuthNotice(`${message} The session cookie will expire within 10 minutes.`);
      }
    };
    const scheduleIdleTimeout=()=>{
      window.clearTimeout(idleTimeout);
      idleTimeout=window.setTimeout(
        ()=>void signOutForInactivity("You were signed out after 10 minutes of inactivity."),
        idleLimit
      );
    };
    const handleActivity=()=>{
      const now=Date.now();
      if(now-lastActivity>=idleLimit) {
        void signOutForInactivity("You were signed out after 10 minutes of inactivity.");
        return;
      }
      lastActivity=now;
      scheduleIdleTimeout();
      if(now-lastRefresh>=sessionRefreshInterval) {
        lastRefresh=now;
        checkSession().catch(error=>{
          if(error.status===401) {
            void signOutForInactivity("Your session expired. Please sign in again.");
            return;
          }
          console.error("Could not refresh the active session.",error);
          setToast("Unable to refresh your session. Check your connection.");
        });
      }
    };
    const handleVisibility=()=>{
      if(document.visibilityState==="visible")handleActivity();
    };

    scheduleIdleTimeout();
    for(const eventName of ["pointerdown","keydown","touchstart","scroll"]) {
      document.addEventListener(eventName,handleActivity,{passive:true});
    }
    window.addEventListener("focus",handleActivity);
    document.addEventListener("visibilitychange",handleVisibility);
    return ()=>{
      active=false;
      window.clearTimeout(idleTimeout);
      for(const eventName of ["pointerdown","keydown","touchstart","scroll"]) {
        document.removeEventListener(eventName,handleActivity);
      }
      window.removeEventListener("focus",handleActivity);
      document.removeEventListener("visibilitychange",handleVisibility);
    };
  },[authStatus]);

  const handleAuthenticate=async(action,username,password)=>{
    const session=await authenticateAccount(action,username,password);
    if(action==="register") {
      const migratedProfile=normalizeProfile({...profile,firstName:profile.firstName||username});
      setProfile(migratedProfile);
      setAuthUser(session.user);
      setAuthStatus("signed-in");
      setAuthNotice("");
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
    setProfile(normalizeProfile(accountData.profile));
    setLogs(accountData.logs||{});
    setExpenses(Array.isArray(accountData.expenses)?accountData.expenses:[]);
    setAuthUser(session.user);
    setDataReady(true);
    setSyncStatus("saved");
    setAuthNotice("");
    setAuthStatus("signed-in");
  };

  const handleSignOut=async()=>{
    setSyncStatus("saving");
    try {
      await saveAccountData({profile,logs,expenses});
      await endSession();
      clearAccountState();
      setAuthNotice("");
      setAuthStatus("signed-out");
    } catch(error) {
      setSyncStatus("error");
      setSyncError(error.message);
    }
  };

  const day = logs[date] || emptyDay();
  const gymWorkout=day.gymWorkout||emptyGymWorkout();
  const profileName=[profile.firstName,profile.lastName].filter(Boolean).join(" ")||authUser?.username||"Your profile";
  const avatarText=profileInitials(profile,authUser?.username);
  const canCalculateTargets=Number.isInteger(Number(profile.age))&&Number(profile.age)>=18&&Number(profile.age)<=100&&
    Number(profile.weight)>=20&&Number(profile.weight)<=500&&Number(profile.height)>=100&&Number(profile.height)<=250&&
    ["female","male","average"].includes(profile.formulaSex)&&
    ["sedentary","lightlyActive","moderatelyActive","veryActive","extraActive"].includes(profile.activityLevel);
  const calculateTargets=()=>{
    try {
      setProfile(current=>({...current,...calculateNutritionTargets(current)}));
      notify("Targets updated. Review and save your profile.");
    } catch(error) {
      notify(error.message);
    }
  };
  const totals = useMemo(()=>({
    kcal:sum(day.meals,"kcal"), protein:sum(day.meals,"protein"),
    carbs:sum(day.meals,"carbs"), fat:sum(day.meals,"fat"), calcium:sum(day.meals,"calcium")
  }),[day.meals]);
  const progress = (v,t) => Math.min(100, Math.round((v/Math.max(1,t))*100));
  const updateDay = (patch) => setLogs(prev=>({...prev,[date]:{...emptyDay(),...(prev[date]||{}),...patch}}));
  const updateGymWorkout = (patch) => {
    const current=logs[date]?.gymWorkout||emptyGymWorkout();
    updateDay({workout:true,gymWorkout:{...current,...patch}});
  };
  const startWorkout = () => updateDay({workout:true,gymWorkout:day.gymWorkout||emptyGymWorkout()});
  const markRestDay = () => updateDay({workout:false});
  const submitExercise = (event) => {
    event.preventDefault();
    const name=exerciseDraft.name.trim();
    const sets=Number(exerciseDraft.sets);
    const reps=Number(exerciseDraft.reps);
    const weight=Number(exerciseDraft.weight)||0;
    if(!name||!Number.isInteger(sets)||sets<1||sets>100||!Number.isInteger(reps)||reps<1||reps>1_000||weight<0||weight>1_000) return;
    const details=day.gymWorkout||emptyGymWorkout();
    const exercise={
      id:editingExerciseId||(crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random())),
      name,sets,reps,weight,
      ...(exerciseDraft.catalogId?{catalogId:exerciseDraft.catalogId}:{}),
      ...(exerciseDraft.muscleGroup?{muscleGroup:exerciseDraft.muscleGroup}:{}),
      ...(exerciseDraft.imageUrl?{imageUrl:exerciseDraft.imageUrl}:{}),
      ...(exerciseDraft.imageAuthor?{imageAuthor:exerciseDraft.imageAuthor}:{}),
      ...(exerciseDraft.licenseName?{licenseName:exerciseDraft.licenseName}:{}),
      ...(exerciseDraft.licenseUrl?{licenseUrl:exerciseDraft.licenseUrl}:{}),
      ...(exerciseDraft.sourceUrl?{sourceUrl:exerciseDraft.sourceUrl}:{})
    };
    const exercises=editingExerciseId
      ? details.exercises.map(item=>item.id===editingExerciseId?exercise:item)
      : [...details.exercises,exercise];
    updateDay({workout:true,gymWorkout:{...details,exercises}});
    setExerciseDraft({name:"",sets:"3",reps:"10",weight:""});
    setEditingExerciseId(null);
    setSelectedCatalogExercise(null);
    setShowCustomExerciseForm(false);
    setShowExerciseLibrary(Boolean(exerciseDraft.catalogId));
  };
  const editExercise = (exercise) => {
    setEditingExerciseId(exercise.id);
    const catalogExercise=exercise.catalogId?{
      catalogId:exercise.catalogId,
      name:exercise.name,
      category:exercise.muscleGroup||"",
      imageUrl:exercise.imageUrl||"",
      imageAuthor:exercise.imageAuthor||"",
      licenseName:exercise.licenseName||"",
      licenseUrl:exercise.licenseUrl||"",
      sourceUrl:exercise.sourceUrl||""
    }:null;
    setSelectedCatalogExercise(catalogExercise);
    setShowCustomExerciseForm(!catalogExercise);
    setShowExerciseLibrary(false);
    setExerciseDraft({
      name:exercise.name,sets:String(exercise.sets),reps:String(exercise.reps),weight:String(exercise.weight),
      catalogId:exercise.catalogId||"",muscleGroup:exercise.muscleGroup||"",imageUrl:exercise.imageUrl||"",
      imageAuthor:exercise.imageAuthor||"",licenseName:exercise.licenseName||"",
      licenseUrl:exercise.licenseUrl||"",sourceUrl:exercise.sourceUrl||""
    });
  };
  const removeExercise = (id) => {
    const details=day.gymWorkout||emptyGymWorkout();
    updateDay({gymWorkout:{...details,exercises:details.exercises.filter(item=>item.id!==id)}});
    if(editingExerciseId===id) {
      setEditingExerciseId(null);
      setExerciseDraft({name:"",sets:"3",reps:"10",weight:""});
      setSelectedCatalogExercise(null);
      setShowCustomExerciseForm(false);
    }
  };
  const openExerciseLibrary = () => {
    setShowExerciseLibrary(true);
    setShowCustomExerciseForm(false);
    setSelectedCatalogExercise(null);
    setEditingExerciseId(null);
    setCatalogSearch("");
  };
  const selectCatalogExercise = (exercise) => {
    setSelectedCatalogExercise(exercise);
    setShowCustomExerciseForm(false);
    setEditingExerciseId(null);
    setShowExerciseLibrary(false);
    setExerciseDraft({
      name:exercise.name,sets:"3",reps:"10",weight:"",
      catalogId:exercise.catalogId,muscleGroup:exercise.category,imageUrl:exercise.imageUrl||"",
      imageAuthor:exercise.imageAuthor||"",licenseName:exercise.licenseName||"",
      licenseUrl:exercise.licenseUrl||"",sourceUrl:exercise.sourceUrl
    });
  };
  const startCustomExercise = () => {
    setSelectedCatalogExercise(null);
    setShowExerciseLibrary(false);
    setShowCustomExerciseForm(true);
    setEditingExerciseId(null);
    setExerciseDraft({name:"",sets:"3",reps:"10",weight:""});
  };
  const cancelExerciseEditor = () => {
    setSelectedCatalogExercise(null);
    setShowCustomExerciseForm(false);
    setEditingExerciseId(null);
    setExerciseDraft({name:"",sets:"3",reps:"10",weight:""});
  };
  const retryExerciseCatalog = () => {
    if(selectedExerciseCategory!==null)delete exerciseCatalogCacheRef.current[selectedExerciseCategory];
    setCatalogRetry(value=>value+1);
  };
  const addFood = (food, qty, mealName) => {
    const q = Math.max(0.1,Number(qty)||1);
    const nutrition = scaleFoodNutrition(food,q);
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random()),
      name:food.name, meal:mealName, qty:q, serving:food.serving,
      ...nutrition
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
    const requiredValues=[customKcal,customProtein].map(Number);
    const optionalValues=[customCarbs,customFat,customCalcium].filter(value=>value!=="").map(Number);
    if(!customName.trim()||customKcal===""||customProtein===""){
      setCustomError("Enter a food name, calories, and protein.");
      return;
    }
    if([...requiredValues,...optionalValues].some(value=>!Number.isFinite(value)||value<0)){
      setCustomError("Nutrition values must be valid numbers of zero or more.");
      return;
    }
    setCustomError("");
    addFood({name:customName.trim(),serving:"custom serving",kcal:Number(customKcal),protein:Number(customProtein),carbs:Number(customCarbs)||0,fat:Number(customFat)||0,calcium:Number(customCalcium)||0},1,meal);
    setCustomName("");setCustomKcal("");setCustomProtein("");setCustomCarbs("");setCustomFat("");setCustomCalcium("");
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
  const workoutHistory=useMemo(()=>Object.entries(logs)
    .filter(([loggedDate,entry])=>/^\d{4}-\d{2}-\d{2}$/.test(loggedDate)&&entry.workout)
    .sort(([dateA],[dateB])=>dateB.localeCompare(dateA))
    .slice(0,7),[logs]);
  const visibleCatalogExercises=useMemo(()=>{
    const search=catalogSearch.trim().toLocaleLowerCase();
    return catalogExercises.filter(exercise=>!search||exercise.name.toLocaleLowerCase().includes(search));
  },[catalogExercises,catalogSearch]);
  const weeklyWorkoutGoal=4;
  const weeklyWorkoutCount=week.filter(({key})=>(logs[key]||emptyDay()).workout).length;
  const maxProtein=Math.max(profile.protein,...week.map(x=>x.protein),1);
  const allFoods=useMemo(()=>[...LOCAL_INDIAN_FOODS,...foodCatalogFoods],[foodCatalogFoods]);
  const filteredFoods=useMemo(()=>filterFoods(allFoods,category,query),[allFoods,category,query]);
  const searchActive=Boolean(query.trim());
  const featuredFoods=useMemo(()=>filterFoods(allFoods,"Indian",""),[allFoods]);
  const displayedFoods=category==="All"&&!searchActive?featuredFoods:filteredFoods;
  const visibleFoods=displayedFoods.slice(0,40);
  const selectedFoodNutrition=scaleFoodNutrition(selectedFood,quantity);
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

  if(authStatus==="checking") return <main className="auth-page"><section className="auth-card"><div className="brand auth-brand"><div className="brand-mark"><Activity size={22}/></div><div><b>fuel<span>fit</span></b><small>YOUR DAILY NUTRITION</small></div></div><p className="auth-intro">Connecting to your secure account…</p></section></main>;
  if(authStatus!=="signed-in") return <AuthScreen onAuthenticate={handleAuthenticate} onRetry={()=>setAuthCheck(value=>value+1)} unavailableMessage={authStatus==="unavailable"?authError:""} notice={authNotice}/>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Activity size={22}/></div><div><b>fuel<span>fit</span></b><small>YOUR DAILY NUTRITION</small></div></div>
      <div className="side-label">WORKSPACE</div>
      {[
        ["Overview",BarChart3],["Daily Fuel",Utensils],["Gym",Dumbbell],["Expenses",Wallet],["Progress",Activity]
      ].map(([name,Icon])=><button key={name} className={`nav-item ${tab===name?"active":""}`} onClick={()=>setTab(name)}><Icon size={18}/>{name}</button>)}
      <div className="side-label second">PERSONAL</div>
      <button className="nav-item" onClick={()=>setShowProfile(true)}><Settings size={18}/>Profile & targets</button>
      <div className="sidebar-bottom"><div className="mini-avatar">{avatarText}</div><div><b>{profileName}</b><small>{profile.goal}</small></div><button className="icon-btn" onClick={()=>setShowProfile(true)} aria-label="Edit profile"><Settings size={16}/></button></div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">YOUR HEALTH, ONE DAY AT A TIME</div><h1>{tab==="Overview"?"Good day. Let's fuel your goals.":tab}</h1></div>
        <div className="top-actions">{tab!=="Expenses"&&<div className="date-pill date-picker"><button type="button" className="date-picker-icon" onClick={openDatePicker} aria-label="Open date picker"><CalendarDays size={16}/></button><input ref={datePickerRef} aria-label="Choose diary date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><button type="button" className="date-picker-trigger" onClick={openDatePicker} aria-label="Open date picker"><ChevronDown size={14}/></button></div>}<span className={`cloud-status ${syncStatus==="error"?"failed":""}`} role="status" title={syncStatus==="error"?syncError:""}>{syncStatus==="saving"?"Saving…":syncStatus==="error"?"Save failed":"Synced"}</span>{syncStatus==="error"&&<button className="text-btn" onClick={()=>setSyncRetry(value=>value+1)}>Retry</button>}<></><button className="avatar" onClick={()=>setShowProfile(true)} aria-label="Open profile">{avatarText}</button><button className="signout-btn" disabled={syncStatus==="saving"} onClick={handleSignOut}>Sign out</button></div>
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
            <div className="panel-heading"><div><h3>Today's Daily Fuel</h3><p>{day.meals.length} food entries logged</p></div><button className="small-add" onClick={()=>setShowAdd(true)}><Plus size={15}/> Add food</button></div>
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

      </>}

      {tab==="Daily Fuel" && <>
        <div className="section-heading">
          <div><h2>Your Daily Fuel</h2><p>A clear timeline of what you ate and how it adds up.</p></div>
          <button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add food</button>
        </div>
        <section className="diary-summary-panel panel">
          <div className="diary-summary-layout">
            <div className="diary-calorie-ring" style={{"--ring-progress":`${progress(totals.kcal,profile.calories)}%`}}>
              <div><b>{Math.round(totals.kcal)}</b><span>of {profile.calories} kcal</span></div>
            </div>
            <div className="diary-summary-copy">
              <span className="eyebrow">DAILY INTAKE</span>
              <h3>{totals.kcal>=profile.calories?"Daily calorie target reached":"Keep building your day"}</h3>
              <p>{day.meals.length} food {day.meals.length===1?"entry":"entries"} logged · {Math.max(0,Math.round(profile.calories-totals.kcal))} kcal to target</p>
            </div>
          </div>
          <div className="diary-targets">
            {[
              ["Protein",totals.protein,profile.protein,"g"],
              ["Carbs",totals.carbs,profile.carbs,"g"],
              ["Fat",totals.fat,profile.fat,"g"],
              ["Calcium",totals.calcium,profile.calcium,"mg"]
            ].map(([label,value,target,unit])=><div className="diary-target" key={label}>
              <span>{label}</span><b>{Math.round(value)}<small> / {target} {unit}</small></b>
              <Progress value={value} target={target}/>
            </div>)}
          </div>
        </section>
        <div className="food-timeline">
          {["Breakfast","Lunch","Dinner","Snacks"].map((mealName,index)=>{
            const entries=day.meals.filter(entry=>entry.meal===mealName);
            return <section className="timeline-meal" key={mealName}>
              <div className="timeline-rail"><span>{String(index+1).padStart(2,"0")}</span></div>
              <div className="timeline-meal-card panel">
                <div className="timeline-meal-heading">
                  <div><span className="eyebrow">{["MORNING","MIDDAY","EVENING","ANYTIME"][index]}</span><h3>{mealName}</h3></div>
                  <div className="timeline-meal-totals">{Math.round(sum(entries,"kcal"))} kcal <span>·</span> {Math.round(sum(entries,"protein"))}g protein</div>
                  <button className="small-add" onClick={()=>{setMeal(mealName);setShowAdd(true);}}><Plus size={14}/> Add</button>
                </div>
                {entries.length?entries.map(entry=><div className="food-row diary-food-row" key={entry.id}>
                  <div className="food-dot"><Utensils size={15}/></div>
                  <div className="food-info"><b>{entry.name}</b><small>{entry.qty} × {entry.serving}</small></div>
                  <div className="food-numbers"><b>{Math.round(entry.kcal)} kcal</b><small>P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g</small></div>
                  <button className="delete-btn" onClick={()=>removeFood(entry.id)} aria-label={`Remove ${entry.name}`}><Trash2 size={15}/></button>
                </div>):<button className="timeline-empty-add" onClick={()=>{setMeal(mealName);setShowAdd(true);}}><Plus size={15}/> Add a food to {mealName.toLowerCase()}</button>}
              </div>
            </section>;
          })}
        </div>
      </>}

      {tab==="Gym" && <div className="gym-page">
        <div className="section-heading gym-page-heading">
          <div><span className="gym-heading-kicker">YOUR TRAINING SPACE</span><h2>Build your strength</h2><p>Log your sessions and keep showing up for yourself.</p></div>
          <span className="gym-goal-label"><Activity size={14}/> Weekly goal · {weeklyWorkoutGoal} sessions</span>
        </div>
        <section className="gym-week-card">
          <div className="gym-week-copy">
            <span className="gym-heading-kicker">WEEKLY MOMENTUM</span>
            <h3>{weeklyWorkoutCount===0?"Your week starts here":weeklyWorkoutCount>=weeklyWorkoutGoal?"Goal reached. Keep moving.":"One session at a time."}</h3>
            <p>{weeklyWorkoutCount>=weeklyWorkoutGoal?"You've hit your workout goal this week.":`${weeklyWorkoutGoal-weeklyWorkoutCount} more ${weeklyWorkoutGoal-weeklyWorkoutCount===1?"session":"sessions"} to reach your weekly goal.`}</p>
            <div className="gym-week-markers" aria-hidden="true">
              {Array.from({length:weeklyWorkoutGoal},(_,index)=><span key={index} className={index<weeklyWorkoutCount?"complete":""}/>)}
            </div>
          </div>
          <div className="gym-week-ring" role="progressbar" aria-label="Weekly workout goal" aria-valuemin="0" aria-valuemax={weeklyWorkoutGoal} aria-valuenow={Math.min(weeklyWorkoutCount,weeklyWorkoutGoal)} style={{"--week-progress":`${Math.min(100,weeklyWorkoutCount/weeklyWorkoutGoal*100)}%`}}>
            <span><b>{weeklyWorkoutCount}</b><small>of {weeklyWorkoutGoal}</small></span>
          </div>
        </section>
        <section className="gym-checkin panel">
          <div>
            <span className="eyebrow">DAILY CHECK-IN · {dateLabel(date).toUpperCase()}</span>
            <h2>Did you work out?</h2>
            <p>Log a session or mark today as a rest day.</p>
          </div>
          <div className="gym-status-actions">
            <button type="button" className={`gym-status-option ${day.workout?"selected":""}`} aria-pressed={day.workout} onClick={startWorkout}><Check size={17}/> Yes, I worked out</button>
            <button type="button" className={`gym-status-option ${!day.workout?"selected":""}`} aria-pressed={!day.workout} onClick={markRestDay}><Activity size={17}/> Rest day</button>
          </div>
        </section>

        {day.workout ? <div className="gym-layout">
          <section className="panel gym-session-panel">
            <div className="panel-heading"><div><h3><Dumbbell size={17}/> Workout details</h3><p>Build a simple log for this session.</p></div><span className="gym-session-date">{dateLabel(date)}</span></div>
            <div className="gym-session-fields">
              <label>Workout type<select value={gymWorkout.type} onChange={event=>updateGymWorkout({type:event.target.value})}><option>Strength training</option><option>Cardio</option><option>Yoga / mobility</option><option>Sports</option><option>Other</option></select></label>
              <label>Duration (minutes)<input type="number" min="0" max="1440" step="1" value={gymWorkout.duration} onChange={event=>{const value=event.target.value;const duration=Number(value);if(value===""||Number.isInteger(duration)&&duration>=0&&duration<=1440)updateGymWorkout({duration:value===""?0:duration});}}/></label>
            </div>
            <div className="gym-exercises">
              <div className="gym-section-heading">
                <div><h4>Exercises</h4><p>Choose a movement and set your reps, sets, and load.</p></div>
                <div className="gym-exercise-toolbar">
                  <span>{gymWorkout.exercises.length} / 50</span>
                  <button type="button" className="secondary-btn" onClick={openExerciseLibrary}><Search size={14}/> Exercise library</button>
                  <button type="button" className="icon-btn gym-custom-exercise" aria-label="Add a custom exercise" title="Add a custom exercise" onClick={startCustomExercise}><Plus size={16}/></button>
                </div>
              </div>
              {showExerciseLibrary&&<section className="gym-exercise-library" aria-label="Exercise library">
                <div className="gym-library-heading">
                  <div><h5>Find an exercise</h5><p>Browse by muscle group or search the catalog.</p></div>
                  <button type="button" className="icon-btn" aria-label="Close exercise library" onClick={()=>setShowExerciseLibrary(false)}><X size={16}/></button>
                </div>
                {catalogCategoriesLoading?<p className="gym-library-message">Loading muscle groups…</p>:exerciseCategories.length>0&&<>
                  <div className="gym-category-tabs" role="tablist" aria-label="Muscle group">
                    {exerciseCategories.map(group=><button type="button" role="tab" aria-selected={selectedExerciseCategory===group.id} className={selectedExerciseCategory===group.id?"selected":""} key={group.id} onClick={()=>{setSelectedExerciseCategory(group.id);setCatalogSearch("");}}>{gymCategoryLabel(group.name)}</button>)}
                  </div>
                  <label className="gym-library-search"><Search size={15}/><input type="search" aria-label="Search exercises" placeholder={`Search ${gymCategoryLabel(exerciseCategories.find(group=>group.id===selectedExerciseCategory)?.name||"")} exercises`} value={catalogSearch} onChange={event=>setCatalogSearch(event.target.value)}/></label>
                  {catalogError?<div className="gym-library-error" role="alert"><p>{catalogError}</p><button type="button" className="secondary-btn" onClick={retryExerciseCatalog}>Retry</button></div>:catalogExercisesLoading?<p className="gym-library-message">Loading exercises…</p>:visibleCatalogExercises.length?<div className="gym-catalog-grid">
                    {visibleCatalogExercises.map(exercise=><article className="gym-catalog-card" key={exercise.catalogId}>
                      <ExerciseImage exercise={exercise}/>
                      <div className="gym-catalog-card-copy">
                        <span className="gym-catalog-category">{gymCategoryLabel(exercise.category)}</span>
                        <b>{exercise.name}</b>
                        {exercise.imageUrl?<small className="gym-image-credit"><a href={exercise.sourceUrl} target="_blank" rel="noreferrer">Image by {exercise.imageAuthor||"contributor"}</a>{exercise.licenseName&&exercise.licenseUrl&&<> · <a href={exercise.licenseUrl} target="_blank" rel="noreferrer">{exercise.licenseName}</a></>}</small>:<small className="gym-image-credit">No image available</small>}
                        <button type="button" className="gym-select-exercise" disabled={gymWorkout.exercises.length>=50} onClick={()=>selectCatalogExercise(exercise)}>Select</button>
                      </div>
                    </article>)}
                  </div>:<p className="gym-library-message">{catalogExercises.length?"No matches. Try another search.":"No exercises found in this group."}</p>}
                  <p className="gym-catalog-credit">Exercise catalog from <a href="https://wger.de" target="_blank" rel="noreferrer">wger</a>. Individual image credits and licenses are shown where available.</p>
                </>}
                {!catalogCategoriesLoading&&!exerciseCategories.length&&catalogError&&<div className="gym-library-error" role="alert"><p>{catalogError}</p><button type="button" className="secondary-btn" onClick={retryExerciseCatalog}>Retry</button></div>}
              </section>}
              {(selectedCatalogExercise||showCustomExerciseForm||editingExerciseId)&&<form className={`gym-exercise-form ${selectedCatalogExercise?"catalog-selected":""}`} onSubmit={submitExercise}>
                {selectedCatalogExercise?<div className="gym-selected-exercise"><ExerciseImage exercise={selectedCatalogExercise}/><div><small>SELECTED EXERCISE</small><b>{selectedCatalogExercise.name}</b><span>{gymCategoryLabel(selectedCatalogExercise.category)}</span></div></div>:<label>Exercise<input type="text" maxLength="100" placeholder="e.g. Squat, bench press, running" value={exerciseDraft.name} onChange={event=>setExerciseDraft({...exerciseDraft,name:event.target.value})} required/></label>}
                <label>Sets<input type="number" min="1" max="100" step="1" value={exerciseDraft.sets} onChange={event=>setExerciseDraft({...exerciseDraft,sets:event.target.value})} required/></label>
                <label>Reps<input type="number" min="1" max="1000" step="1" value={exerciseDraft.reps} onChange={event=>setExerciseDraft({...exerciseDraft,reps:event.target.value})} required/></label>
                <label>Load (kg)<input type="number" min="0" max="1000" step="0.5" placeholder="Bodyweight" value={exerciseDraft.weight} onChange={event=>setExerciseDraft({...exerciseDraft,weight:event.target.value})}/></label>
                <button className="primary-btn" type="submit" disabled={gymWorkout.exercises.length>=50&&!editingExerciseId}><Plus size={15}/>{editingExerciseId?"Save":"Add to workout"}</button>
                <button className="secondary-btn gym-cancel-edit" type="button" onClick={cancelExerciseEditor}>Cancel</button>
              </form>}
              {!selectedCatalogExercise&&!showCustomExerciseForm&&!editingExerciseId&&<div className="gym-custom-prompt">Select an exercise from the library or <button type="button" onClick={startCustomExercise}>add a custom movement</button>.</div>}
              {gymWorkout.exercises.length?<div className="gym-exercise-list">
                {gymWorkout.exercises.map(exercise=><div className="gym-exercise-row" key={exercise.id}>
                  <ExerciseImage exercise={exercise} compact/>
                  <div className="gym-exercise-info"><b>{exercise.name}</b><small>{exercise.sets} sets × {exercise.reps} reps · {exercise.weight?`${exercise.weight} kg`:"Bodyweight"}</small>{exercise.imageUrl&&<small className="gym-image-credit"><a href={exercise.sourceUrl} target="_blank" rel="noreferrer">Image by {exercise.imageAuthor||"contributor"}</a>{exercise.licenseName&&exercise.licenseUrl&&<> · <a href={exercise.licenseUrl} target="_blank" rel="noreferrer">{exercise.licenseName}</a></>}</small>}</div>
                  <button type="button" className="icon-btn" aria-label={`Edit ${exercise.name}`} onClick={()=>editExercise(exercise)}><Pencil size={14}/></button>
                  <button type="button" className="delete-btn" aria-label={`Remove ${exercise.name}`} onClick={()=>removeExercise(exercise.id)}><Trash2 size={15}/></button>
                </div>)}
              </div>:<div className="gym-empty-exercises">No exercises added yet. Browse the catalog or add your own exercise.</div>}
            </div>
            <label className="gym-notes">Session notes<textarea rows="3" maxLength="1000" placeholder="How did the workout feel? Add any notes." value={gymWorkout.notes} onChange={event=>updateGymWorkout({notes:event.target.value})}/></label>
          </section>
          <aside className="panel gym-session-summary">
            <span className="eyebrow">SESSION SUMMARY</span>
            <h3>{gymWorkout.type}</h3>
            <div className="gym-summary-stat"><span>Duration</span><b>{gymWorkout.duration} min</b></div>
            <div className="gym-summary-stat"><span>Exercises</span><b>{gymWorkout.exercises.length}</b></div>
            <div className="gym-summary-stat"><span>Total sets</span><b>{gymWorkout.exercises.reduce((total,exercise)=>total+exercise.sets,0)}</b></div>
            <p className="helper-text">Your workout is saved with the selected date and included in weekly workout-day progress.</p>
          </aside>
        </div>:<section className="panel gym-rest-card">
          <div className="gym-rest-icon"><Activity size={22}/></div>
          <div><h3>{day.gymWorkout?"Rest day selected":"No workout logged yet"}</h3><p>{day.gymWorkout?"Your existing exercise details are kept if you switch back to a workout.":"Mark a workout above to add exercises, duration, and notes."}</p></div>
        </section>}

        <section className="panel gym-history">
          <div className="panel-heading"><div><h3>Recent workouts</h3><p>Your latest logged training days.</p></div><Dumbbell size={18}/></div>
          {workoutHistory.length?<div className="gym-history-list">{workoutHistory.map(([loggedDate,entry])=>{
            const session=entry.gymWorkout;
            return <button type="button" className="gym-history-row" key={loggedDate} onClick={()=>setDate(loggedDate)}>
              <span className="gym-history-date">{dateLabel(loggedDate)}</span>
              <span className="gym-history-description"><b>{session?.type||"Workout"}</b><small>{session?.exercises?.length?`${session.exercises.length} exercises · ${session.duration||0} min`:"Workout marked complete"}</small></span>
              <ChevronDown size={15}/>
            </button>;
          })}</div>:<p className="gym-history-empty">No workouts logged yet. Your completed sessions will appear here.</p>}
        </section>
      </div>}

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

      {tab==="Progress" && <><div className="section-heading"><div><h2>Your progress</h2><p>Consistency beats perfection. Review your last seven days.</p></div></div><section className="macro-grid"><MacroCard title="Avg. protein" value={round(week.reduce((a,b)=>a+b.protein,0)/7)} target={profile.protein} unit="g/day" icon={Dumbbell} color="green"/><MacroCard title="Avg. calories" value={Math.round(week.reduce((a,b)=>a+b.kcal,0)/7)} target={profile.calories} unit="kcal/day" icon={Flame} color="orange"/><MacroCard title="Workout days" value={weeklyWorkoutCount} target={weeklyWorkoutGoal} unit="days" icon={Activity} color="blue"/><MacroCard title="Logged days" value={week.filter(x=>x.kcal>0).length} target={7} unit="days" icon={CalendarDays} color="purple"/></section><section className="panel weekly-panel"><div className="panel-heading"><div><h3>Daily protein</h3><p>Grams of protein logged each day</p></div></div><div className="chart">{week.map(d=><div className="chart-col" key={d.key}><div className="bar-wrap"><div className="target-line" style={{bottom:`${Math.min(100,profile.protein/maxProtein*100)}%`}}></div><div className={`bar ${d.protein>=profile.protein?"hit":""}`} style={{height:`${Math.max(d.protein?4:0,d.protein/maxProtein*100)}%`}}></div></div><small>{d.label}</small><b>{Math.round(d.protein)}g</b></div>)}</div></section><section className="panel workout-panel"><div><h3><Dumbbell size={18}/> Workout completed today?</h3><p>Log your workout type, exercises, sets, and session notes in the Gym module.</p></div><button className={`workout-toggle ${day.workout?"done":""}`} onClick={()=>setTab("Gym")}><Dumbbell size={16}/>{day.workout?"Review workout":"Open Gym"}</button></section></>}

      <footer>FuelFit · Your diary, expenses, and profile sync to your private account. <button onClick={()=>setShowProfile(true)}>Edit profile & targets</button></footer>
    </main>

    {showAdd && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAdd(false)}}>
      <div className="modal food-modal" role="dialog" aria-modal="true" aria-labelledby="add-fuel-title">
        <div className="food-modal-head">
          <div>
            <span className="eyebrow">YOUR FOOD DIARY</span>
            <h2 id="add-fuel-title">Add fuel</h2>
            <p>Find an everyday food or log your own recipe.</p>
          </div>
          <span className="food-catalog-badge"><Apple size={15}/>{foodCatalogLoaded?allFoods.length.toLocaleString("en-IN"):"2,000+"} foods</span>
          <button className="icon-btn" onClick={()=>setShowAdd(false)} aria-label="Close food search"><X/></button>
        </div>

        <div className="food-modal-content">
          <section className="food-search-column" aria-label="Search foods">
            <label className="field-label">Add to meal</label>
            <div className="meal-tabs">{["Breakfast","Lunch","Dinner","Snacks"].map(m=><button key={m} className={meal===m?"selected":""} onClick={()=>setMeal(m)}>{m}</button>)}</div>
            <div className="search-box food-search-box"><Search size={18}/><input id="food-search" placeholder="Try idli, dal, paneer, mango..." value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search foods"/></div>
            <div className="filter-tabs food-filter-tabs">{["All","Indian","Protein","Calcium","Carbs"].map(c=><button key={c} className={category===c?"chosen":""} onClick={()=>setCategory(c)}>{c==="Indian"?"Indian picks":c}</button>)}</div>
            <div className="food-results-heading">
              <b>{searchActive?`${filteredFoods.length.toLocaleString("en-IN")} ${filteredFoods.length===1?"match":"matches"}`:category==="All"?"Indian picks":`${category} foods`}</b>
              <small>{foodCatalogLoading?"Loading full catalog…":foodCatalogError?"Catalog unavailable":displayedFoods.length>visibleFoods.length?`Showing ${visibleFoods.length} of ${displayedFoods.length.toLocaleString("en-IN")}`:`${displayedFoods.length.toLocaleString("en-IN")} ${displayedFoods.length===1?"food":"foods"}`}</small>
            </div>
            <div className={`food-picker ${visibleFoods.length<5?"short-results":""}`}>
              {visibleFoods.map(f=><button key={f.id} className={`food-option ${selectedFood.id===f.id?"picked":""}`} onClick={()=>{setSelectedFood(f);setQuantity("1")}}>
                <span className="food-option-copy">
                  <b>{f.name}</b>
                  <small>{f.serving} · {Math.round(f.kcal)} kcal · {round(f.protein)}g protein</small>
                </span>
                <span className="food-option-source">{f.indian?`Indian · ${f.source==="USDA FoodData Central"?"USDA":"estimate"}`:f.source==="USDA FoodData Central"?"USDA":"Estimate"}</span>
                {selectedFood.id===f.id?<Check size={17}/>:<Plus size={17}/>}
              </button>)}
              {foodCatalogLoading&&!visibleFoods.length&&<div className="food-no-results"><Search size={19}/><b>Loading the food library</b><span>Your local food catalog is being prepared.</span></div>}
              {!foodCatalogLoading&&!foodCatalogError&&!visibleFoods.length&&<div className="food-no-results"><Search size={19}/><b>No matches yet</b><span>Try another spelling or switch the food filter.</span></div>}
              {foodCatalogError&&<div className="food-catalog-error" role="status"><span>{foodCatalogError}</span><button onClick={()=>setFoodCatalogRetry(value=>value+1)}>Retry</button></div>}
            </div>
          </section>

          <aside className="food-detail-panel">
            <div className="food-detail-topline"><span><Check size={14}/> Selected food</span><small>{selectedFood.source==="USDA FoodData Central"?"USDA reference":selectedFood.source}</small></div>
            <h3>{selectedFood.name}</h3>
            <p className="food-detail-serving">{selectedFood.serving} serving · {selectedFood.source==="USDA FoodData Central"?"USDA reference values":"FuelFit estimate"}</p>
            <div className="food-nutrition-grid">
              {[
                {label:"Calories",value:selectedFoodNutrition.kcal,unit:"kcal"},
                {label:"Protein",value:selectedFoodNutrition.protein,unit:"g"},
                {label:"Carbs",value:selectedFoodNutrition.carbs,unit:"g"},
                {label:"Fat",value:selectedFoodNutrition.fat,unit:"g"},
                {label:"Calcium",value:selectedFoodNutrition.calcium,unit:"mg"}
              ].map(item=><div key={item.label}><small>{item.label}</small><b>{item.value}<span>{item.unit}</span></b></div>)}
            </div>
            <div className="food-amount-control">
              <label className="field-label" htmlFor="food-quantity">{selectedFood.source==="USDA FoodData Central"?"Quantity (100 g portions)":"Servings"}</label>
              <input id="food-quantity" type="number" min="0.1" step="0.5" value={quantity} onChange={e=>setQuantity(e.target.value)}/>
              <small>{Math.max(0.1,Number(quantity)||1)} × {selectedFood.serving}</small>
            </div>
            <button className="primary-btn food-add-btn" onClick={()=>addFood(selectedFood,quantity,meal)}><Plus size={16}/> Add to {meal.toLowerCase()}</button>
          </aside>
        </div>

        <details className="custom-entry food-custom-entry">
          <summary><Sparkles size={16}/> Add a custom food</summary>
          <p>Enter the nutrition from a label or your own recipe for one serving.</p>
          <div className="custom-grid food-custom-grid">
            <label>Food name<input maxLength="120" placeholder="e.g. homemade sambar" value={customName} onChange={e=>setCustomName(e.target.value)}/></label>
            <label>Calories (kcal)<input min="0" type="number" placeholder="Required" value={customKcal} onChange={e=>setCustomKcal(e.target.value)}/></label>
            <label>Protein (g)<input min="0" type="number" placeholder="Required" value={customProtein} onChange={e=>setCustomProtein(e.target.value)}/></label>
            <label>Carbs (g)<input min="0" type="number" placeholder="Optional" value={customCarbs} onChange={e=>setCustomCarbs(e.target.value)}/></label>
            <label>Fat (g)<input min="0" type="number" placeholder="Optional" value={customFat} onChange={e=>setCustomFat(e.target.value)}/></label>
            <label>Calcium (mg)<input min="0" type="number" placeholder="Optional" value={customCalcium} onChange={e=>setCustomCalcium(e.target.value)}/></label>
            <button className="secondary-btn" onClick={addCustom}>Add custom food</button>
          </div>
          {customError&&<small className="food-custom-error" role="alert">{customError}</small>}
          <small>Custom entries are saved to today’s diary. Name, calories, and protein are required.</small>
        </details>
      </div>
    </div>}

    {showProfile && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowProfile(false)}}>
      <div className="modal profile-modal">
        <div className="modal-head"><div><span className="eyebrow">PERSONALISE YOUR TRACKER</span><h2>Profile & daily targets</h2></div><button className="icon-btn" onClick={()=>setShowProfile(false)} aria-label="Close profile"><X/></button></div>
        <section className="profile-section">
          <h3>About you</h3>
          <div className="form-grid">
            <Field label="First name" type="text" value={profile.firstName} onChange={value=>setProfile({...profile,firstName:value})}/>
            <Field label="Last name" type="text" value={profile.lastName} onChange={value=>setProfile({...profile,lastName:value})}/>
            <Field label="Age (years)" min="18" max="100" step="1" value={profile.age} onChange={value=>setProfile({...profile,age:value===""?"":Number(value)})}/>
            <div className="field"><label htmlFor="profile-formula-sex">Formula input</label><select id="profile-formula-sex" value={profile.formulaSex} onChange={event=>setProfile({...profile,formulaSex:event.target.value})}><option value="average">Use average estimate</option><option value="female">Female equation</option><option value="male">Male equation</option></select></div>
            <Field label="Weight (kg)" min="20" max="500" step="0.1" value={profile.weight} onChange={value=>setProfile({...profile,weight:Number(value)})}/>
            <Field label="Height (cm)" min="100" max="250" step="0.1" value={profile.height} onChange={value=>setProfile({...profile,height:Number(value)})}/>
            <div className="field"><label htmlFor="profile-activity-level">Activity level</label><select id="profile-activity-level" value={profile.activityLevel} onChange={event=>setProfile({...profile,activityLevel:event.target.value})}><option value="">Choose an activity level</option><option value="sedentary">Sedentary — little or no exercise</option><option value="lightlyActive">Lightly active — light exercise 1–3 days/week</option><option value="moderatelyActive">Moderately active — exercise 3–5 days/week</option><option value="veryActive">Very active — hard exercise 6–7 days/week</option><option value="extraActive">Extra active — very hard training or physical work</option></select></div>
            <div className="field"><label htmlFor="profile-goal">Goal</label><select id="profile-goal" value={profile.goal} onChange={event=>setProfile({...profile,goal:event.target.value})}><option>Muscle gain + strength</option><option>Fat loss + muscle gain</option><option>General fitness</option><option>Weight maintenance</option></select></div>
          </div>
        </section>
        <section className="profile-section">
          <div className="calculator-heading"><div><h3>Estimate daily targets</h3><p>Use your details to calculate a starting point.</p></div><button className="secondary-btn" type="button" disabled={!canCalculateTargets} onClick={calculateTargets}>Calculate targets</button></div>
          <div className="form-grid">
            <Field label="Calories (kcal)" value={profile.calories} onChange={value=>setProfile({...profile,calories:Number(value)})}/>
            <Field label="Protein (g)" value={profile.protein} onChange={value=>setProfile({...profile,protein:Number(value)})}/>
            <Field label="Carbs (g)" value={profile.carbs} onChange={value=>setProfile({...profile,carbs:Number(value)})}/>
            <Field label="Fat (g)" value={profile.fat} onChange={value=>setProfile({...profile,fat:Number(value)})}/>
            <Field label="Calcium (mg)" value={profile.calcium} onChange={value=>setProfile({...profile,calcium:Number(value)})}/>
          </div>
        </section>
        <div className="profile-note"><CircleHelp size={16}/><span>Adult estimates use the Mifflin–St Jeor resting-energy equation, activity and goal adjustments. Protein and calcium are general starting points; review or edit any value. Not medical advice, and not for pregnancy, breastfeeding, or people under 18.</span></div>
        <button className="primary-btn full-btn" onClick={()=>setShowProfile(false)}>Save profile</button>
      </div>
    </div>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function Progress({value,target,color}) { return <div className="progress-track"><div className={`progress-fill ${color||""}`} style={{width:`${Math.min(100,value/Math.max(1,target)*100)}%`}}/></div>; }
function MacroCard({title,value,target,unit,icon:Icon,color}) {
  const pct=Math.round(value/Math.max(1,target)*100);
  return <div className={`macro-card ${color}`}><div className="macro-top"><span>{title}</span><div className="macro-icon"><Icon size={17}/></div></div><div className="macro-value">{Math.round(value*10)/10}<small> {unit}</small></div><Progress value={value} target={target}/><div className="macro-foot"><span>{pct}% of goal</span><span>Goal {target}{unit==="kcal"?"":" "+unit}</span></div></div>;
}
function Field({label,value,onChange,type="number",min,max,step}) {
  const inputId=`field-${label.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return <div className="field"><label htmlFor={inputId}>{label}</label><input id={inputId} type={type} min={min} max={max} step={step} value={value} onChange={event=>onChange(event.target.value)}/></div>;
}

export default App;
