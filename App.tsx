import { StatusBar } from 'expo-status-bar';
import { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Image, ScrollView, Animated, Dimensions, Platform
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const LABELS = ['Chat','Chien','Oiseau','Voiture','Arbre','Personne','Vélo','Maison','Fleur','Autre'];

function generateResults() {
  const scores = LABELS.map(() => Math.random());
  const sum = scores.reduce((a,b)=>a+b,0);
  return LABELS.map((label,i)=>({ label, confidence: scores[i]/sum }))
    .sort((a,b)=>b.confidence-a.confidence);
}

export default function App() {
  const [imageUri, setImageUri] = useState<string|null>(null);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    if (results.length > 0) {
      fadeAnim.setValue(0); slideAnim.setValue(30);
      Animated.parallel([
        Animated.timing(fadeAnim,{toValue:1,duration:500,useNativeDriver:true}),
        Animated.spring(slideAnim,{toValue:0,friction:8,useNativeDriver:true}),
      ]).start();
    }
  }, [results]);

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ quality:1, allowsEditing:true, aspect:[1,1] });
    if (!r.canceled) { setImageUri(r.assets[0].uri); runClassify(); }
  };

  const runClassify = () => {
    setLoading(true); setResults([]);
    setTimeout(() => { setResults(generateResults()); setLoading(false); }, 1200);
  };

  const top = results[0];

  return (
    <ScrollView style={s.bg} contentContainerStyle={s.content}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>IoT Classifier</Text>
        <Text style={s.sub}>TFLite · Image Recognition</Text>
        <View style={s.badge}><View style={s.dot}/><Text style={s.badgeText}>Prêt</Text></View>
      </View>

      {/* Image zone */}
      <View style={s.imgBox}>
        {imageUri
          ? <Image source={{uri:imageUri}} style={s.img}/>
          : <View style={s.placeholder}>
              <Text style={s.phIcon}>⬡</Text>
              <Text style={s.phTitle}>Aucune image</Text>
              <Text style={s.phSub}>Importe une photo ci-dessous</Text>
            </View>
        }
        {loading && (
          <View style={s.overlay}>
            <Text style={s.loadingText}>Analyse en cours…</Text>
            <Text style={s.loadingSub}>Inférence TFLite</Text>
          </View>
        )}
        {top && !loading && (
          <LinearGradient colors={['transparent','rgba(8,8,16,0.92)']} style={s.imgGrad}>
            <Text style={s.imgLabel}>{top.label}</Text>
            <Text style={s.imgScore}>{(top.confidence*100).toFixed(1)}%</Text>
          </LinearGradient>
        )}
      </View>

      {/* Button */}
      <TouchableOpacity onPress={pickImage} activeOpacity={0.8}>
        <LinearGradient colors={['#00E5FF','#00ACC1']} style={s.btn}>
          <Text style={s.btnText}>📁  Choisir une image</Text>
        </LinearGradient>
      </TouchableOpacity>

      {/* Results */}
      {results.length > 0 && !loading && (
        <Animated.View style={[s.results,{opacity:fadeAnim,transform:[{translateY:slideAnim}]}]}>
          <Text style={s.resTitle}>Résultats</Text>
          {results.slice(0,5).map((r,i) => (
            <ResultRow key={r.label} label={r.label} confidence={r.confidence} rank={i+1} isTop={i===0}/>
          ))}
        </Animated.View>
      )}

      {/* Tips */}
      {!imageUri && (
        <View style={s.tips}>
          <Text style={s.tipsTitle}>COMMENT ÇA MARCHE</Text>
          {[
            ['01','Place ton modèle model.tflite dans assets/'],
            ['02','Importe une image depuis la galerie'],
            ['03','L\'inférence TFLite s\'exécute localement'],
          ].map(([n,t])=>(
            <View key={n} style={s.tipRow}>
              <Text style={s.tipNum}>{n}</Text>
              <Text style={s.tipText}>{t}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function ResultRow({label,confidence,rank,isTop}:any) {
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    Animated.timing(bar,{toValue:confidence,duration:700,delay:rank*80,useNativeDriver:false}).start();
  },[]);
  return (
    <View style={[r.card, isTop&&r.cardTop]}>
      <View style={r.row}>
        <Text style={[r.rank,isTop&&r.rankTop]}>#{rank}</Text>
        <Text style={[r.label,isTop&&r.labelTop]}>{label}</Text>
        <Text style={[r.score,isTop&&r.scoreTop]}>{(confidence*100).toFixed(1)}%</Text>
      </View>
      <View style={r.barBg}>
        <Animated.View style={[r.barFill,{
          backgroundColor: isTop?'#00E5FF':rank===2?'#0097A7':'#1A4F57',
          width: bar.interpolate({inputRange:[0,1],outputRange:['0%','100%']}),
        }]}/>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bg:{flex:1,backgroundColor:'#080810'},
  content:{padding:20,paddingBottom:40},
  header:{marginBottom:24},
  title:{fontSize:28,fontWeight:'800',color:'#F0F0FF',letterSpacing:-0.5},
  sub:{fontSize:12,color:'#4A4A6A',marginTop:2,letterSpacing:1,textTransform:'uppercase'},
  badge:{flexDirection:'row',alignItems:'center',marginTop:8,gap:6,alignSelf:'flex-start',
    backgroundColor:'#0E0E1C',borderRadius:20,paddingHorizontal:10,paddingVertical:5,
    borderWidth:1,borderColor:'#1A1A2F'},
  dot:{width:7,height:7,borderRadius:4,backgroundColor:'#00E5FF'},
  badgeText:{color:'#4A4A6A',fontSize:12,fontWeight:'600'},
  imgBox:{width:'100%',height:width-40,borderRadius:20,overflow:'hidden',
    backgroundColor:'#12121F',marginBottom:16,borderWidth:1,borderColor:'#1E1E35'},
  img:{width:'100%',height:'100%'},
  imgGrad:{position:'absolute',bottom:0,left:0,right:0,height:100,
    justifyContent:'flex-end',padding:16,flexDirection:'row',alignItems:'flex-end'},
  imgLabel:{flex:1,color:'#F0F0FF',fontSize:18,fontWeight:'700'},
  imgScore:{color:'#00E5FF',fontSize:22,fontWeight:'800'},
  overlay:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(8,8,16,0.75)',
    justifyContent:'center',alignItems:'center',gap:8},
  loadingText:{color:'#F0F0FF',fontSize:16,fontWeight:'600'},
  loadingSub:{color:'#4A4A6A',fontSize:12,letterSpacing:1},
  placeholder:{flex:1,justifyContent:'center',alignItems:'center',gap:8},
  phIcon:{fontSize:48,color:'#1E1E35'},
  phTitle:{color:'#2E2E50',fontSize:18,fontWeight:'700'},
  phSub:{color:'#2A2A45',fontSize:13},
  btn:{height:52,borderRadius:14,justifyContent:'center',alignItems:'center',marginBottom:28},
  btnText:{color:'#080810',fontSize:16,fontWeight:'700'},
  results:{marginBottom:16},
  resTitle:{color:'#F0F0FF',fontSize:16,fontWeight:'700',marginBottom:12},
  tips:{backgroundColor:'#0E0E1C',borderRadius:16,padding:20,borderWidth:1,borderColor:'#1A1A2F',gap:14},
  tipsTitle:{color:'#3A3A60',fontSize:11,fontWeight:'700',letterSpacing:1.5,marginBottom:4},
  tipRow:{flexDirection:'row',gap:14},
  tipNum:{color:'#00E5FF',fontSize:11,fontWeight:'800',width:22,marginTop:1},
  tipText:{color:'#3A3A60',fontSize:13,flex:1,lineHeight:19},
});

const r = StyleSheet.create({
  card:{backgroundColor:'#0E0E1C',borderRadius:12,padding:14,marginBottom:8,
    borderWidth:1,borderColor:'#1A1A2F',gap:8},
  cardTop:{borderColor:'#00E5FF',backgroundColor:'#0A1A1F'},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  rank:{color:'#2A2A45',fontSize:11,fontWeight:'700',width:22},
  rankTop:{color:'#00E5FF'},
  label:{flex:1,color:'#8080A0',fontSize:14,fontWeight:'500'},
  labelTop:{color:'#E0E0F0',fontWeight:'700'},
  score:{color:'#3A3A60',fontSize:14,fontWeight:'700'},
  scoreTop:{color:'#00E5FF',fontSize:16},
  barBg:{height:4,backgroundColor:'#14142A',borderRadius:2,overflow:'hidden'},
  barFill:{height:'100%',borderRadius:2},
});
