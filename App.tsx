import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Animated, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { chargerIA } from './src/ia';
import { apprendre, lireMemoire, Memoire, oublier, reconnaitre } from './src/ia/apprentissage';
import { lirePixels } from './src/ia/image';
import type { Analyse, Prediction } from './src/ia/modele';

const CLE_MEMOIRE = 'classes-apprises';

/** Laisse l'écran se redessiner avant un calcul qui l'occupe entièrement. */
const laisserAfficher = () => new Promise((suite) => { setTimeout(suite, 50); });

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function App() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [analyse, setAnalyse] = useState<Analyse | null>(null);
  const [memoire, setMemoire] = useState<Memoire>([]);
  const [nom, setNom] = useState('');
  const [etat, setEtat] = useState('Chargement du modèle…');
  const [pret, setPret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState('');
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    AsyncStorage.getItem(CLE_MEMOIRE)
      .then((texte) => setMemoire(lireMemoire(texte)))
      .catch((e) => setErreur(`Classes enregistrées illisibles : ${message(e)}`));
    laisserAfficher().then(chargerIA)
      .then(({ moteur }) => { setPret(true); setEtat(`Prêt · calcul local (${moteur})`); })
      .catch((e) => { setEtat('Modèle indisponible'); setErreur(message(e)); });
  }, []);

  useEffect(() => {
    if (analyse) {
      fadeAnim.setValue(0); slideAnim.setValue(30);
      Animated.parallel([
        Animated.timing(fadeAnim,{toValue:1,duration:500,useNativeDriver:true}),
        Animated.spring(slideAnim,{toValue:0,friction:8,useNativeDriver:true}),
      ]).start();
    }
  }, [analyse, fadeAnim, slideAnim]);

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ quality: 1, allowsEditing: true, aspect: [1, 1] });
    if (r.canceled) return;
    const { uri, width, height } = r.assets[0];
    setImageUri(uri);
    setAnalyse(null);
    setErreur('');
    setLoading(true);
    await laisserAfficher();
    try {
      const { modele } = await chargerIA();
      setAnalyse(await modele.analyser(await lirePixels(uri, width, height)));
    } catch (e) {
      setErreur(`Analyse impossible : ${message(e)}`);
    } finally {
      setLoading(false);
    }
  };

  const enregistrer = (suivante: Memoire) => {
    setMemoire(suivante);
    AsyncStorage.setItem(CLE_MEMOIRE, JSON.stringify(suivante))
      .catch((e) => setErreur(`Enregistrement impossible : ${message(e)}`));
  };

  const enseigner = () => {
    if (!analyse || !nom.trim()) return;
    enregistrer(apprendre(memoire, nom, analyse.empreinte));
    setNom('');
  };

  const personnelles = analyse ? reconnaitre(memoire, analyse.empreinte) : [];
  const top = personnelles[0] ?? analyse?.predictions[0];
  const inactif = !pret || loading;

  return (
    <ScrollView style={s.bg} contentContainerStyle={s.content}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>IoT Classifier</Text>
        <Text style={s.sub}>MobileNet · 100 % sur l'appareil</Text>
        <View style={s.badge}><View style={[s.dot, !pret && s.dotOff]}/><Text style={s.badgeText}>{etat}</Text></View>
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
            <Text style={s.loadingSub}>Le calcul se fait sur l'appareil</Text>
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
      <TouchableOpacity onPress={pickImage} activeOpacity={0.8} disabled={inactif} style={inactif && s.inactif}>
        <LinearGradient colors={['#00E5FF','#00ACC1']} style={s.btn}>
          <Text style={s.btnText}>📁  Choisir une image</Text>
        </LinearGradient>
      </TouchableOpacity>

      {erreur !== '' && <Text style={s.erreur}>{erreur}</Text>}

      {/* Results */}
      {analyse && !loading && (
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          {personnelles.length > 0 && <Resultats titre="Parmi tes classes" lignes={personnelles} />}
          <Resultats titre="Parmi les 1000 classes d'ImageNet" lignes={analyse.predictions} />
        </Animated.View>
      )}

      {/* Learning */}
      {analyse && !loading && (
        <View style={s.bloc}>
          <Text style={s.tipsTitle}>APPRENDRE CETTE IMAGE</Text>
          <TextInput
            style={s.champ}
            value={nom}
            onChangeText={setNom}
            onSubmitEditing={enseigner}
            placeholder="Nom de la classe, par exemple : vis"
            placeholderTextColor="#6A6A90"
            maxLength={40}
          />
          <TouchableOpacity onPress={enseigner} disabled={!nom.trim()} style={[s.btnAppr, !nom.trim() && s.inactif]}>
            <Text style={s.btnApprText}>Apprendre</Text>
          </TouchableOpacity>
        </View>
      )}
      {memoire.length > 0 && (
        <View style={s.bloc}>
          <Text style={s.tipsTitle}>CLASSES APPRISES</Text>
          {memoire.map((c) => (
            <View key={c.nom} style={r.row}>
              <Text style={r.label}>{c.nom}</Text>
              <Text style={r.score}>{c.photos} photo{c.photos > 1 ? 's' : ''}</Text>
              <TouchableOpacity onPress={() => enregistrer(oublier(memoire, c.nom))} accessibilityLabel={`Oublier ${c.nom}`}>
                <Text style={s.oublier}>Oublier</Text>
              </TouchableOpacity>
            </View>
          ))}
          {memoire.length === 1 && <Text style={s.tipText}>Apprends une deuxième classe pour pouvoir comparer.</Text>}
        </View>
      )}

      {/* Tips */}
      {!imageUri && (
        <View style={s.tips}>
          <Text style={s.tipsTitle}>COMMENT ÇA MARCHE</Text>
          {[
            ['01','Choisis une photo dans la galerie'],
            ['02','Le modèle la reconnaît sur l\'appareil, sans l\'envoyer'],
            ['03','Donne-lui un nom pour qu\'il apprenne une nouvelle classe'],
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

function Resultats({ titre, lignes }: { titre: string; lignes: Prediction[] }) {
  return (
    <View style={s.results}>
      <Text style={s.resTitle}>{titre}</Text>
      {lignes.slice(0, 5).map((l, i) => (
        <ResultRow key={i} label={l.label} confidence={l.confidence} rank={i + 1} isTop={i === 0} />
      ))}
    </View>
  );
}

function ResultRow({ label, confidence, rank, isTop }: Prediction & { rank: number; isTop: boolean }) {
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(bar, { toValue: confidence, duration: 700, delay: rank * 80, useNativeDriver: false }).start();
  }, [bar, confidence, rank]);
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
  content:{padding:20,paddingTop:48,paddingBottom:40,width:'100%',maxWidth:520,alignSelf:'center'},
  header:{marginBottom:24},
  title:{fontSize:28,fontWeight:'800',color:'#F0F0FF',letterSpacing:-0.5},
  sub:{fontSize:12,color:'#8A8AAE',marginTop:2,letterSpacing:1,textTransform:'uppercase'},
  badge:{flexDirection:'row',alignItems:'center',marginTop:8,gap:6,alignSelf:'flex-start',
    backgroundColor:'#0E0E1C',borderRadius:20,paddingHorizontal:10,paddingVertical:5,
    borderWidth:1,borderColor:'#1A1A2F'},
  dot:{width:7,height:7,borderRadius:4,backgroundColor:'#00E5FF'},
  dotOff:{backgroundColor:'#6A6A90'},
  inactif:{opacity:0.45},
  erreur:{color:'#FF8A80',fontSize:14,marginBottom:20},
  bloc:{backgroundColor:'#0E0E1C',borderRadius:16,padding:20,borderWidth:1,borderColor:'#1A1A2F',gap:14,marginBottom:16},
  champ:{backgroundColor:'#14142A',borderRadius:10,paddingHorizontal:14,height:46,color:'#F0F0FF',fontSize:15},
  btnAppr:{height:46,borderRadius:10,borderWidth:1,borderColor:'#00E5FF',justifyContent:'center',alignItems:'center'},
  btnApprText:{color:'#00E5FF',fontSize:15,fontWeight:'700'},
  oublier:{color:'#FF8A80',fontSize:13,paddingVertical:6},
  badgeText:{color:'#8A8AAE',fontSize:12,fontWeight:'600'},
  imgBox:{width:'100%',aspectRatio:1,borderRadius:20,overflow:'hidden',
    backgroundColor:'#12121F',marginBottom:16,borderWidth:1,borderColor:'#1E1E35'},
  img:{width:'100%',height:'100%'},
  imgGrad:{position:'absolute',bottom:0,left:0,right:0,height:100,
    justifyContent:'flex-end',padding:16,flexDirection:'row',alignItems:'flex-end'},
  imgLabel:{flex:1,color:'#F0F0FF',fontSize:18,fontWeight:'700'},
  imgScore:{color:'#00E5FF',fontSize:22,fontWeight:'800'},
  overlay:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(8,8,16,0.75)',
    justifyContent:'center',alignItems:'center',gap:8},
  loadingText:{color:'#F0F0FF',fontSize:16,fontWeight:'600'},
  loadingSub:{color:'#8A8AAE',fontSize:12,letterSpacing:1},
  placeholder:{flex:1,justifyContent:'center',alignItems:'center',gap:8},
  phIcon:{fontSize:48,color:'#1E1E35'},
  phTitle:{color:'#8A8AAE',fontSize:18,fontWeight:'700'},
  phSub:{color:'#8A8AAE',fontSize:13},
  btn:{height:52,borderRadius:14,justifyContent:'center',alignItems:'center',marginBottom:28},
  btnText:{color:'#080810',fontSize:16,fontWeight:'700'},
  results:{marginBottom:16},
  resTitle:{color:'#F0F0FF',fontSize:16,fontWeight:'700',marginBottom:12},
  tips:{backgroundColor:'#0E0E1C',borderRadius:16,padding:20,borderWidth:1,borderColor:'#1A1A2F',gap:14},
  tipsTitle:{color:'#8A8AAE',fontSize:11,fontWeight:'700',letterSpacing:1.5,marginBottom:4},
  tipRow:{flexDirection:'row',gap:14},
  tipNum:{color:'#00E5FF',fontSize:11,fontWeight:'800',width:22,marginTop:1},
  tipText:{color:'#8A8AAE',fontSize:13,flex:1,lineHeight:19},
});

const r = StyleSheet.create({
  card:{backgroundColor:'#0E0E1C',borderRadius:12,padding:14,marginBottom:8,
    borderWidth:1,borderColor:'#1A1A2F',gap:8},
  cardTop:{borderColor:'#00E5FF',backgroundColor:'#0A1A1F'},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  rank:{color:'#8A8AAE',fontSize:11,fontWeight:'700',width:22},
  rankTop:{color:'#00E5FF'},
  label:{flex:1,color:'#8080A0',fontSize:14,fontWeight:'500'},
  labelTop:{color:'#E0E0F0',fontWeight:'700'},
  score:{color:'#8A8AAE',fontSize:14,fontWeight:'700'},
  scoreTop:{color:'#00E5FF',fontSize:16},
  barBg:{height:4,backgroundColor:'#14142A',borderRadius:2,overflow:'hidden'},
  barFill:{height:'100%',borderRadius:2},
});
