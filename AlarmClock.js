import { StatusBar } from "expo-status-bar";
import {Stylesheet, Text, View,Presssable,TextInput} from "react-native";
import * as Notifications from 'expo-notifications';
import {useEffect,useState} from "react";
import {LogBox} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

LogBox.ignoreLogs(["New NativeEventEmotter"]) 
LogBox.ignoreAllLogs();
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
    }),
});


export default function AlarmCLock(){
   const notificationListener = useRef(); 
   const [notification,setNotificationHandler] = useState(false);
   const [hourr,setHour] = useState("");
   const [minute,setMinute] = useState("");
   const [ampm,setAmPm] = useState("");
   const [notificationId,setNotificationId] = useState("none");

useEfffect(()=>{
    getData();
    notificationListener.current=
    Notifications.addNotificationResponseReceivedListener((notification)=>{
        setNotification(notification);
})
return ()=>{
    Notifications.removedNotificationSubscription(
        notificationListener.current
    );
}
},[ ])

let date=new data();
data.setSeconds(DataTransfer.getSeconds()+5);

async function scheduleNotification(){  
    console.log(notificationId);
    if(notificationId=="none"){
        var newHourr=parseInt(hourr);
        if(anpm ==="pm"){
            newHourr=newHourr+12;
        }
        const identifier= await Notifications.scheduleNotificationAync({
            content:{
                title:"Alarm",
                body:"Time to Wake up",
                data:{data: "Your morning alarm data "},
            },
            trigger:{
                hour:newHourr,
                minute:parseInt(minutee),
                repeats:true,
            
            }
        });
        serAmpm("")
        setHour("")
        setMinute("")
        console.log(data);
        console.log(identifier);
        setNotificationId(identifier)
        storeData(identifier)
    }else{
        alert("Turn off alarm before starting a new one")
    }
}
   return (
        
        <View>
        <Text>
            Work 
        </Text>
        </View>
        
    );
}

const styles = Stylesheet.create({
    container:{
        flex:1,
        backgroundColor: "#fff",
        alignItems:"center",
        justifyzcontent:"center",
    },
});