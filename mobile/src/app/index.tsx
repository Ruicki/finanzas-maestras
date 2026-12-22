import { Redirect } from 'expo-router';
import Captura from '../../modules/captura/src';

export default function Index() {
    return <Redirect href={Captura.estado().conectado ? '/quick-add' : '/login'} />;
}
