// src/app/faq/page.tsx
// Page FAQ — questions fréquentes des joueurs et MJ

import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'

// Structure d'une entrée FAQ
type FAQEntry = {
    question: string
    answer: string
}

// Un thème regroupe plusieurs questions
type FAQTheme = {
    title: string
    entries: FAQEntry[]
}

// Les questions/réponses
const FAQ_THEMES: FAQTheme[] = [
    {
        title: "C'est quoi\u00A0? (Questions générales)",
        entries: [
            {
                question: "C'est quoi RPGers\u00A0?",
                answer:
                    "RPGers est un festival de jeux, jeu de rôle sur table, GN, Soirée enquête, jeux de société, ... Cette partie du site est dédié aux parties de jeu de rôle. Des maitres ou maîtresse de jeu propose des parties ouvertes à tous les niveaux, et les joueurs s'inscrivent aux tablées qui les intéressent.",
            },
            {
                question: "C'est quoi un jeu de rôle\u00A0?",
                answer:
                    "Le jeu de rôle c'est un jeu de narration partagée. les gens composent des histoires à plusieurs. C'est au croisement du théâtre, du conte, du jeu de société."
            },
            {
                question: "Comment se passe une partie de jeu de rôle\u00A0?",
                answer:
                    "Dans sa forme classique, un·e meneur·euse de jeu propose une aventure et les joueurs incarnent chacun un personnage. Ensemble, ils construisent une histoire en improvisant les actions et les dialogues de leurs personnages, tandis que le MJ décrit le monde, joue les personnages secondaires et arbitre les situations à l'aide de règles, souvent des jets de dés. Une partie peut durer de vingt minutes à plusieurs heures."
            },
            {
                question: "Dois-je avoir de l'expérience pour participer\u00A0?",
                answer:
                    "Pas du tout\u00A0! Beaucoup de tablées sont ouvertes aux débutants. Regarde la description de chaque partie\u00A0: les MJ précisent généralement le niveau requis.",
            },
            {
                question: "Y a-t-il un règlement de la convention\u00A0?",
                answer: "Oui. Le respect de tous les participants est non négociable. Tout comportement problématique peut être signalé via le formulaire «\u00A0Signaler\u00A0» accessible depuis le menu.",
            },
            {
                question: "C'est quoi un compte «\u00A0Enfant\u00A0»\u00A0?",
                answer: "Un compte enfant est un compte qui limite la vue de certaines parties de JDR qui ne sont pas adaptées.",
            },
            {
                question: "J'ai crée mon compte «\u00A0Enfant\u00A0», puis-je le changer\u00A0?",
                answer: "Oui mais pas directement. Demande à un gentil bénévole de le faire pour toi à la tente JDR.",
            },
        ],
    },
    {
        title: "Questions des joueurs (PJ)",
        entries: [
            {
                question: "Comment m'inscrire à une tablée\u00A0?",
                answer: "Connecte-toi, parcours la liste des tablées disponibles et clique sur «\u00A0S'inscrire\u00A0».",
            },
            {
                question: "Est-ce que je peux voir la liste de mes tablées\u00A0?",
                answer: "Oui\u00A0! Connecte-toi puis clique sur ton pseudo dans la barre de navigation.",
            },
            {
                question: "Comment annuler mon inscription\u00A0?",
                answer: "Rends-toi sur la tablée concernée et clique sur «\u00A0Annuler mon inscription\u00A0». Pense à le faire le plus tôt possible pour libérer la place à quelqu'un d'autre\u00A0!",
            },
            {
                question: "Que sont les places «\u00A0Admin\u00A0»\u00A0?",
                answer: "Chaque tablée dispose de 1 à 2 places réservées pour les inscriptions sur places auprès de la tente JDR. Pour pouvoir y accéder, il faut se rendre physiquement à la tente JDR et s’inscrire via le bénévole sur place. Elles sont visibles mais non réservables par les joueurs en ligne. Cependant, le jour J à une heure du début de la partie, ces places Admin deviendront disponibles pour tout le monde et les réservations pourront alors se faire en ligne même pour ces places.",
            },
            {
                question: "Comment signaler un problème ou un bug\u00A0?",
                answer: "Utilise le lien «\u00A0Signaler\u00A0» dans la barre de navigation. Ton signalement est transmis à l'équipe d'organisation qui sera alors informée et essaiera de le traiter si possible et ce dans les meilleurs délais.",
            },
        ],
    },
    {
        title: "Questions des maîtres de jeu (MJ)",
        entries: [
            {
                question: "Comment créer une tablée\u00A0?",
                answer: "Depuis la page d'accueil, clique sur «\u00A0Créer une tablée\u00A0». Tu pourras renseigner le titre, le système de jeu, le créneau horaire, le nombre de joueurs et une description de ta partie.",
            },
            {
                question: "Puis-je ajouter des amis / des gens qui me le demandent à ma partie\u00A0?",
                answer: "Oui\u00A0! Mais pour ça tu vas devoir aller le faire avec un bénévole à la tente JDR",
            },
            {
                question: "Puis-je modifier ma tablée après création\u00A0?",
                answer: "Oui, jusqu'à une heure avant que la partie ne commence. Rends-toi sur ta tablée et clique sur «\u00A0Modifier\u00A0». NOTE Tu ne peux pas modifier que certains paramètres toutefois.",
            },
            {
                question: "Puis-je annuler ma tablée après création\u00A0?",
                answer: "Oui, pour cela, fais un mail à contact@rpgers.fr en précisant la table que tu souhaites annuler et sa date et ses horaires.",
            },
        ],
    },
]

export default async function FAQPage() {
    const session = await getSession()
    if (!session) redirect('/login')

    return (
        <>
            <Navbar pseudo={session.pseudo} isAdmin={session.isAdmin} isAdult={session.isAdult} />
            <main className="container" style={{ maxWidth: '720px', margin: '0 auto', padding: '2rem 1rem' }}>
                <h1 style={{ marginBottom: '0.25rem' }}>FAQ</h1>
                <p className="text-muted" style={{ marginBottom: '2rem' }}>
                    Questions fréquentes sur la convention et l'application.
                </p>

                {/* Affiche chaque entrée FAQ */}
                {FAQ_THEMES.map((theme, themeIndex) => (
                    <section key={themeIndex} style={{ marginBottom: '2.5rem' }}>

                        {/* Titre du thème */}
                        <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
                            {theme.title}
                        </h2>

                        {/* Questions du thème */}
                        {theme.entries.map((entry, entryIndex) => (
                            <div key={entryIndex} style={{ marginBottom: '1.25rem' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '0.3rem' }}>
                                    {entry.question}
                                </h3>
                                <p style={{ margin: 0 }}>{entry.answer}</p>
                            </div>
                        ))}

                    </section>
                ))}
            </main>
        </>
    )
}