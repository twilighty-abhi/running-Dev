import { useTitle } from '../hooks.ts'
export function About() {
  useTitle('About')
  return <div className="paper"><div className="in band"><div className="prose">
    <h1>About Running Dev</h1>
    <p>Running Dev is a free, open-source course on advanced DevOps, for engineers who already ship software. It is about judgement: what to build at your size, what to leave out, and what to do when it breaks.</p>
    <h2>What is real and what is a model</h2>
    <p>Tiffin is a fictional company. The live incidents and labs are small simulations, and each one states its assumptions. They are for building intuition, not for capacity planning.</p>
    <p>The outages under Real outages did happen. They are retold from the companies' own reports, which are linked beside each step. Where a report leaves something open, the page says so.</p>
    <h2>How it is made</h2>
    <p>Most of the text and code was written with AI agents and checked against the sources listed on each page. That does not make it free of mistakes. No outside expert has reviewed every page yet. If something is wrong, please report it: the link is on every lesson.</p>
    <h2>Practise on real machines</h2>
    <p>Simulations teach you what to do. Your hands still need real terminals. The home lab part shows how to build one at any budget, starting with the laptop you have. The repository has <a href="https://github.com/twilighty-abhi/running-Dev/tree/main/companion">rundev</a>, a small tool that creates a real cluster, breaks it and checks your repair. <a href="https://killercoda.com">Killercoda</a>, <a href="https://labs.iximiuz.com">iximiuz Labs</a> and <a href="https://sadservers.com">SadServers</a> are good places to practise.</p>
    <h2>Your data</h2>
    <p>There is no account and no tracking. Your progress stays in this browser.</p>
    <h2>Keyboard</h2>
    <p>Press / to search. Use G, C, P and R for Production, Course, Practice and Record, the square brackets for the previous and next lesson, and the arrow keys inside a story.</p>
    <h2>Thanks</h2>
    <p>The visual style is inspired by the craft of CRED's products. Running Dev is not affiliated with CRED or with any company it describes. Made by <a href="https://abhiramnj.com">Abhiram N J</a> and released under the MIT licence.</p>
  </div></div></div>
}
